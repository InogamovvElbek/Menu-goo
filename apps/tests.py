from datetime import timedelta

from django.core.cache import cache
from unittest.mock import patch

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from .models import Booking, Category, Dish, Order, OrderItem, RestaurantSettings, Table, User


def future_day(n=1):
    return timezone.localdate() + timedelta(days=n)


class BaseCase(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.table = Table.objects.create(number=1, seats=4, pos_x=10, pos_y=10)
        self.table2 = Table.objects.create(number=2, seats=2, pos_x=50, pos_y=50)
        self.guest = User.objects.create_user('guest@example.com')
        self.admin = User.objects.create_user('admin@example.com', 'pass12345', is_staff=True)

    def payload(self, **kw):
        data = {
            'full_name': 'Ali Valiyev', 'phone_number': '+998 90 123 45 67',
            'telegram_username': '@ali_v1', 'guests_count': 2,
            'booking_date': str(future_day()), 'start_time': '18:00',
            'table': self.table.id, 'comment': '',
        }
        data.update(kw)
        return data


class AuthTests(BaseCase):
    def test_admin_login_only_for_staff(self):
        ok = self.client.post('/api/v1/auth/login/', {'email': 'admin@example.com', 'password': 'pass12345'})
        self.assertEqual(ok.status_code, 200)
        self.guest.set_password('x12345678'); self.guest.save()
        no = self.client.post('/api/v1/auth/login/', {'email': 'guest@example.com', 'password': 'x12345678'})
        self.assertEqual(no.status_code, 400)


VERIFY = 'apps.services.id_token.verify_oauth2_token'


@override_settings(GOOGLE_CLIENT_ID='test-client')
class GoogleLoginTests(APITestCase):
    def login(self, path, email):
        with patch(VERIFY, return_value={'email': email, 'email_verified': True}):
            return self.client.post(f'/api/v1/auth/{path}', {'credential': 'x'})

    def test_guest_account_is_created(self):
        self.assertEqual(self.login('google/', 'Guest@Example.com').status_code, 200)
        self.assertTrue(User.objects.filter(email='guest@example.com').exists())

    def test_guest_sign_in_tells_whether_user_is_admin(self):
        User.objects.create_user('a@example.com', is_staff=True)
        self.assertTrue(self.login('google/', 'a@example.com').data['is_staff'])
        self.assertFalse(self.login('google/', 'g@example.com').data['is_staff'])

    def test_guest_sign_in_tells_whether_user_is_waiter(self):
        User.objects.create_user('w@example.com', is_waiter=True)
        self.assertTrue(self.login('google/', 'W@Example.com').data['is_waiter'])
        self.assertFalse(self.login('google/', 'g@example.com').data['is_waiter'])

    def test_roles_are_required(self):
        User.objects.create_user('w@example.com', is_waiter=True)
        User.objects.create_user('a@example.com', is_staff=True)
        for path, email, code in [
            ('google/admin/', 'a@example.com', 200),
            ('google/admin/', 'w@example.com', 400),
            ('google/admin/', 'nobody@example.com', 400),
            ('google/waiter/', 'w@example.com', 200),
            ('google/waiter/', 'a@example.com', 200),
            ('google/waiter/', 'nobody@example.com', 400),
        ]:
            with self.subTest(path=path, email=email):
                self.assertEqual(self.login(path, email).status_code, code)
        self.assertFalse(User.objects.filter(email='nobody@example.com').exists())

    def test_admin_gives_and_removes_waiter_role(self):
        self.client.force_authenticate(User.objects.create_user('a@example.com', is_staff=True))
        User.objects.create_user('guest@example.com')
        response = self.client.post('/api/v1/admin/waiters/', {'email': 'guest@example.com'})
        self.assertEqual(response.status_code, 201)
        self.client.delete(f"/api/v1/admin/waiters/{response.data['id']}/")
        self.assertFalse(User.objects.filter(is_waiter=True).exists())


class BookingTests(BaseCase):
    def test_requires_sign_in(self):
        self.assertEqual(self.client.post('/api/v1/bookings/', self.payload()).status_code, 401)

    def test_create_normalises_fields_and_computes_end(self):
        self.client.force_authenticate(self.guest)
        r = self.client.post('/api/v1/bookings/', self.payload(), format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data['phone_number'], '+998901234567')
        self.assertEqual(r.data['telegram_username'], 'ali_v1')
        self.assertEqual(r.data['end_time'], '20:00:00')
        self.assertEqual(r.data['status'], 'pending')

    def test_validation_errors(self):
        self.client.force_authenticate(self.guest)
        cases = [
            {'phone_number': '12345'},
            {'telegram_username': 'ab'},
            {'guests_count': 5},
            {'booking_date': str(future_day(10))},
            {'booking_date': str(future_day(-1))},
            {'start_time': '18:10'},
            {'start_time': '08:00'},
            {'start_time': '22:30'},
        ]
        for extra in cases:
            cache.clear()
            r = self.client.post('/api/v1/bookings/', self.payload(**extra), format='json')
            self.assertEqual(r.status_code, 400, (extra, r.data))

    def test_overlap_returns_409_and_cancelled_frees_table(self):
        self.client.force_authenticate(self.guest)
        first = self.client.post('/api/v1/bookings/', self.payload(), format='json')
        other = User.objects.create_user('other@example.com')
        self.client.force_authenticate(other)
        clash = self.client.post('/api/v1/bookings/', self.payload(start_time='19:00'), format='json')
        self.assertEqual(clash.status_code, 409)
        adjacent = self.client.post('/api/v1/bookings/', self.payload(start_time='20:00'), format='json')
        self.assertEqual(adjacent.status_code, 201)
        Booking.objects.filter(pk=first.data['id']).update(status='cancelled')
        again = self.client.post('/api/v1/bookings/', self.payload(start_time='18:00', telegram_username='bob_bob'),
                                 format='json')
        self.assertEqual(again.status_code, 201, again.data)

    def test_max_three_active_bookings(self):
        self.client.force_authenticate(self.guest)
        for hour in ('10:00', '12:00', '14:00'):
            self.assertEqual(self.client.post('/api/v1/bookings/', self.payload(start_time=hour),
                                              format='json').status_code, 201)
        r = self.client.post('/api/v1/bookings/', self.payload(start_time='16:00'), format='json')
        self.assertEqual(r.status_code, 400)

    def test_tables_endpoint_marks_booked_and_unsuitable(self):
        self.client.force_authenticate(self.guest)
        self.client.post('/api/v1/bookings/', self.payload(), format='json')
        r = self.client.get('/api/v1/tables/', {'date': str(future_day()), 'time': '19:00', 'guests': 3})
        rows = {t['number']: t for t in r.data}
        self.assertTrue(rows[1]['is_booked'])
        self.assertFalse(rows[2]['is_booked'])
        self.assertFalse(rows[2]['is_suitable'])
        free = self.client.get('/api/v1/tables/', {'date': str(future_day()), 'time': '20:00'})
        self.assertFalse(any(t['is_booked'] for t in free.data))

    def test_my_bookings_only_own(self):
        self.client.force_authenticate(self.guest)
        self.client.post('/api/v1/bookings/', self.payload(), format='json')
        self.client.force_authenticate(User.objects.create_user('x@example.com'))
        self.assertEqual(self.client.get('/api/v1/bookings/mine/').data['count'], 0)


class OrderTests(BaseCase):
    def setUp(self):
        super().setUp()
        cat = Category.objects.create(name='Main')
        self.dish = Dish.objects.create(category=cat, name='Plov', price=45000)
        self.booking = Booking.objects.create(
            user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=future_day(),
            start_time='18:00', end_time='20:00', status=Booking.Status.CONFIRMED)

    def test_guest_cannot_preorder(self):
        self.client.force_authenticate(self.guest)
        body = {'items': [{'dish': self.dish.id, 'quantity': 2}]}
        r = self.client.put(f'/api/v1/bookings/{self.booking.id}/order/', body, format='json')
        self.assertEqual(r.status_code, 404)

    def test_admin_sees_order_and_can_filter_by_it(self):
        order = Order.objects.create(booking=self.booking, total_price=90000)
        OrderItem.objects.create(order=order, dish=self.dish, quantity=2, unit_price=45000)
        Booking.objects.create(
            user=self.guest, table=self.table2, full_name='Vali', phone_number='+998901234568',
            telegram_username='vali_v1', guests_count=2, booking_date=future_day(),
            start_time='18:00', end_time='20:00')
        self.client.force_authenticate(self.admin)
        with_order = self.client.get('/api/v1/admin/bookings/', {'has_order': 'true'}).data
        self.assertEqual([b['id'] for b in with_order['results']], [self.booking.id])
        item = with_order['results'][0]['order']['items'][0]
        self.assertEqual((item['dish_name'], item['quantity']), ('Plov', 2))
        without = self.client.get('/api/v1/admin/bookings/', {'has_order': 'false'}).data
        self.assertEqual([b['full_name'] for b in without['results']], ['Vali'])


class MenuAndAdminTests(BaseCase):
    def test_menu_hides_inactive_and_unavailable(self):
        c = Category.objects.create(name='Soups')
        Category.objects.create(name='Hidden', is_active=False)
        Dish.objects.create(category=c, name='Shurpa', price=30000)
        Dish.objects.create(category=c, name='Gone', price=1, is_available=False)
        data = self.client.get('/api/v1/menu/').data
        self.assertEqual([x['name'] for x in data], ['Soups'])
        self.assertEqual([d['name'] for d in data[0]['dishes']], ['Shurpa'])

    def test_menu_is_localized_by_accept_language_with_fallback(self):
        c = Category.objects.create(name='Soups', translations={'ru': {'name': 'Супы'}})
        Dish.objects.create(category=c, name='Shurpa', price=1, weight='400 g',
                            translations={'ru': {'name': 'Шурпа', 'weight': '400 г'}})
        ru = self.client.get('/api/v1/menu/', HTTP_ACCEPT_LANGUAGE='ru').data[0]
        self.assertEqual((ru['name'], ru['dishes'][0]['name'], ru['dishes'][0]['weight']), ('Супы', 'Шурпа', '400 г'))
        en = self.client.get('/api/v1/menu/', HTTP_ACCEPT_LANGUAGE='en-US').data[0]
        self.assertEqual((en['name'], en['dishes'][0]['name']), ('Soups', 'Shurpa'))

    def test_admin_translations_are_validated_and_cleaned(self):
        self.client.force_authenticate(self.admin)
        c = Category.objects.create(name='X')
        r = self.client.patch(f'/api/v1/admin/categories/{c.id}/', {'translations': {'de': {'name': 'Y'}}}, format='json')
        self.assertEqual(r.status_code, 400)
        r = self.client.patch(f'/api/v1/admin/categories/{c.id}/',
                              {'translations': {'ru': {'name': ' Икс ', 'junk': 'z'}, 'en': {'name': ''}}}, format='json')
        self.assertEqual(r.status_code, 200)
        c.refresh_from_db()
        self.assertEqual(c.translations, {'ru': {'name': 'Икс'}})

    def test_admin_endpoints_need_staff(self):
        self.assertEqual(self.client.get('/api/v1/admin/dishes/').status_code, 401)
        self.client.force_authenticate(self.guest)
        self.assertEqual(self.client.get('/api/v1/admin/dishes/').status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get('/api/v1/admin/dishes/').status_code, 200)

    def test_admin_quick_patch_status_and_manual_booking(self):
        self.client.force_authenticate(self.admin)
        c = Category.objects.create(name='X')
        d = Dish.objects.create(category=c, name='D', price=1000)
        r = self.client.patch(f'/api/v1/admin/dishes/{d.id}/', {'price': 2000, 'is_available': False})
        self.assertEqual(r.status_code, 200)
        r = self.client.post('/api/v1/admin/bookings/', self.payload(user_email='walkin@example.com'), format='json')
        self.assertEqual(r.status_code, 201, r.data)
        r = self.client.patch(f"/api/v1/admin/bookings/{r.data['id']}/", {'status': 'confirmed', 'admin_note': 'called', 'deposit_paid': 30000})
        self.assertEqual((r.status_code, r.data['status']), (200, 'confirmed'))
        listing = self.client.get('/api/v1/admin/bookings/', {'search': 'walkin'})
        self.assertEqual(listing.data['count'], 1)

    def test_cancelled_booking_leaves_admin_list(self):
        self.client.force_authenticate(self.admin)
        r = self.client.post('/api/v1/admin/bookings/', self.payload(user_email='walkin@example.com'), format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.client.patch(f"/api/v1/admin/bookings/{r.data['id']}/", {'status': 'cancelled'})
        self.assertEqual(self.client.get('/api/v1/admin/bookings/').data['count'], 0)
        self.assertEqual(self.client.get('/api/v1/admin/bookings/', {'status': ''}).data['count'], 0)
        self.assertEqual(self.client.get('/api/v1/admin/bookings/', {'status': 'cancelled'}).data['count'], 1)

    def test_same_table_and_time_cannot_be_booked_twice(self):
        self.client.force_authenticate(self.guest)
        first = self.client.post('/api/v1/bookings/', self.payload(), format='json')
        self.assertEqual(first.status_code, 201, first.data)
        other = User.objects.create_user('other@example.com')
        self.client.force_authenticate(other)
        # Same table, overlapping time (30 min later) -> rejected.
        r = self.client.post('/api/v1/bookings/', self.payload(start_time='18:30'), format='json')
        self.assertEqual(r.status_code, 409)
        self.client.force_authenticate(self.admin)
        r = self.client.post('/api/v1/admin/bookings/', self.payload(user_email='w@example.com'), format='json')
        self.assertEqual(r.status_code, 409)

    def test_reactivating_cancelled_booking_cannot_double_book(self):
        self.client.force_authenticate(self.guest)
        first = self.client.post('/api/v1/bookings/', self.payload(), format='json').data['id']
        self.client.force_authenticate(self.admin)
        self.client.patch(f'/api/v1/admin/bookings/{first}/', {'status': 'cancelled'})
        # The freed table is booked by someone else...
        other = User.objects.create_user('other@example.com')
        self.client.force_authenticate(other)
        second = self.client.post('/api/v1/bookings/', self.payload(), format='json')
        self.assertEqual(second.status_code, 201, second.data)
        # ...so the admin cannot bring the cancelled one back for the same slot.
        self.client.force_authenticate(self.admin)
        for status in ('pending', 'confirmed'):
            r = self.client.patch(f'/api/v1/admin/bookings/{first}/', {'status': status, 'deposit_paid': 30000})
            self.assertEqual(r.status_code, 409, (status, r.data))
        active = Booking.objects.filter(table=self.table, status__in=Booking.ACTIVE_STATUSES).count()
        self.assertEqual(active, 1)
        # Other status changes still work.
        self.assertEqual(self.client.patch(f'/api/v1/admin/bookings/{first}/', {'status': 'no_show'}).status_code, 200)

    def test_admin_settings(self):
        self.client.force_authenticate(self.admin)
        r = self.client.patch('/api/v1/admin/settings/', {'booking_days_ahead': 3})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(RestaurantSettings.load().booking_days_ahead, 3)
        self.assertEqual(self.client.get('/api/v1/settings/public/').status_code, 200)


class RevenueTests(BaseCase):
    def test_deposit_is_revenue_as_soon_as_it_is_taken(self):
        booking = Booking.objects.create(
            user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=future_day(2),
            start_time='18:00', end_time='20:00')
        self.client.force_authenticate(self.admin)
        url = f'/api/v1/admin/bookings/{booking.id}/'
        self.client.patch(url, {'status': 'confirmed', 'deposit_paid': 30000}, format='json')
        data = self.client.get('/api/v1/admin/revenue/').data
        self.assertEqual((data['today']['total'], data['total'], data['count']), (30000, 30000, 0))

    def test_deposits_count_once_and_not_as_visits(self):
        for hour, status, paid, deposit in [
            (10, 'completed', 87000, 30000),  # deposit is inside the bill
            (12, 'completed', 0, 30000),
            (14, 'cancelled', None, 30000),
            (16, 'no_show', None, 30000),
            (18, 'cancelled', None, None),
            (20, 'confirmed', None, 30000),  # received, visit still to come
        ]:
            Booking.objects.create(
                user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
                telegram_username='ali_v1', guests_count=2, booking_date=timezone.localdate(),
                start_time=f'{hour}:00', end_time=f'{hour + 1}:00', status=status,
                paid_amount=paid, deposit_paid=deposit)
        self.client.force_authenticate(self.admin)
        data = self.client.get('/api/v1/admin/revenue/').data
        self.assertEqual((data['total'], data['count'], data['average']), (207000, 2, 58500))
        self.assertEqual((data['today']['total'], data['today']['count']), (207000, 2))

    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.admin)
        cat = Category.objects.create(name='Main')
        self.dish = Dish.objects.create(category=cat, name='Plov', price=45000)

    def booking(self, day, **kw):
        return Booking.objects.create(
            user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=day,
            start_time='18:00', end_time='20:00', **kw)

    def complete(self, b, **extra):
        return self.client.patch(f'/api/v1/admin/bookings/{b.id}/', {'status': 'completed', **extra}, format='json')

    def test_completing_defaults_paid_amount_to_order_total_or_zero(self):
        today = timezone.localdate()
        with_order = self.booking(today, status='confirmed')
        order = Order.objects.create(booking=with_order, total_price=90000)
        OrderItem.objects.create(order=order, dish=self.dish, quantity=2, unit_price=45000)
        self.assertEqual(self.complete(with_order).data['paid_amount'], '90000')
        plain = self.booking(today, status='confirmed')
        self.assertEqual(self.complete(plain).data['paid_amount'], '0')
        explicit = self.booking(today, status='confirmed')
        self.assertEqual(self.complete(explicit, paid_amount=125000).data['paid_amount'], '125000')
        self.assertEqual(self.complete(self.booking(today), paid_amount=-5).status_code, 400)

    def test_report_counts_only_completed_and_fills_empty_days(self):
        today = timezone.localdate()
        yesterday = today - timedelta(days=1)
        self.booking(today, status='completed', paid_amount=100000)
        self.booking(today, status='completed', paid_amount=50000)
        self.booking(yesterday, status='completed', paid_amount=30000)
        self.booking(today, status='no_show', paid_amount=999999)
        self.booking(today, status='confirmed')
        r = self.client.get('/api/v1/admin/revenue/', {'date_from': str(yesterday - timedelta(days=1)), 'date_to': str(today)})
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual((r.data['total'], r.data['count'], r.data['average']), (180000, 3, 60000))
        self.assertEqual([(d['total'], d['count']) for d in r.data['days']], [(0, 0), (30000, 1), (150000, 2)])
        self.assertEqual((r.data['today']['total'], r.data['today']['count']), (150000, 2))

    def test_report_defaults_to_last_30_days_and_validates_range(self):
        r = self.client.get('/api/v1/admin/revenue/')
        self.assertEqual((r.status_code, len(r.data['days'])), (200, 30))
        self.assertEqual(self.client.get('/api/v1/admin/revenue/', {'date_from': '2026-02-10', 'date_to': '2026-02-01'}).status_code, 400)
        self.assertEqual(self.client.get('/api/v1/admin/revenue/', {'date_from': 'bad'}).status_code, 400)
        self.assertEqual(self.client.get('/api/v1/admin/revenue/', {'date_from': '2024-01-01', 'date_to': '2026-01-01'}).status_code, 400)
        self.client.force_authenticate(self.guest)
        self.assertEqual(self.client.get('/api/v1/admin/revenue/').status_code, 403)


class ProtectedDeleteAndFloorTests(BaseCase):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.admin)
        cat = Category.objects.create(name='Salads')
        self.dish = Dish.objects.create(category=cat, name='Caesar', price=38000)
        booking = Booking.objects.create(
            user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=future_day(), start_time='18:00', end_time='20:00')
        order = Order.objects.create(booking=booking)
        OrderItem.objects.create(order=order, dish=self.dish, quantity=1, unit_price=38000)

    def test_deleting_used_dish_table_or_category_returns_409(self):
        for url, code in [(f'/api/v1/admin/dishes/{self.dish.id}/', 'dish_in_use'),
                          (f'/api/v1/admin/tables/{self.table.id}/', 'table_in_use'),
                          (f'/api/v1/admin/categories/{self.dish.category_id}/', 'category_in_use')]:
            r = self.client.delete(url)
            self.assertEqual(r.status_code, 409, url)
            self.assertEqual(r.data['code'], code)
        self.assertTrue(Dish.objects.filter(id=self.dish.id).exists())
        self.assertTrue(Table.objects.filter(id=self.table.id).exists())

    def test_unused_table_still_deletes(self):
        self.assertEqual(self.client.delete(f'/api/v1/admin/tables/{self.table2.id}/').status_code, 204)

    def test_floor_is_saved_validated_and_listed(self):
        r = self.client.post('/api/v1/admin/tables/', {'number': 9, 'seats': 4, 'floor': 2, 'pos_x': 50, 'pos_y': 50}, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['floor'], 2)
        self.assertEqual(self.client.post('/api/v1/admin/tables/', {'number': 10, 'seats': 4, 'floor': 0}).status_code, 400)
        slots = self.client.get('/api/v1/tables/', {'date': str(future_day()), 'time': '12:00', 'guests': 2}).data
        self.assertEqual({t['number']: t['floor'] for t in slots}, {1: 1, 2: 1, 9: 2})


class WaiterTests(BaseCase):
    def setUp(self):
        super().setUp()
        self.waiter = User.objects.create_user('waiter@example.com', 'pass12345', is_waiter=True)
        cat = Category.objects.create(name='Mains')
        self.plov = Dish.objects.create(category=cat, name='Plov', price=35000)
        self.soup = Dish.objects.create(category=cat, name='Soup', price=20000)
        self.booking = Booking.objects.create(
            user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=timezone.localdate(),
            start_time='00:00', end_time='02:00', status=Booking.Status.CONFIRMED)
        self.url = f'/api/v1/waiter/bookings/{self.booking.id}/items/'

    def add(self, dish, delta=1):
        return self.client.post(self.url, {'dish': dish.id, 'delta': delta}, format='json')

    def test_waiter_cannot_use_admin_api(self):
        self.client.force_authenticate(self.waiter)
        self.assertEqual(self.client.get('/api/v1/admin/bookings/').status_code, 403)

    def test_guests_cannot_use_waiter_api(self):
        self.client.force_authenticate(self.guest)
        self.assertEqual(self.client.get('/api/v1/waiter/bookings/').status_code, 403)
        self.assertEqual(self.add(self.plov).status_code, 403)

    def test_plus_merges_rows_keeps_old_price_and_minus_removes(self):
        self.client.force_authenticate(self.waiter)
        self.add(self.plov)
        self.add(self.plov)
        self.plov.price = 40000
        self.plov.save()
        r = self.add(self.plov)  # third portion: same row, price it was first added at
        self.assertEqual(r.status_code, 200)
        self.assertEqual([(i['quantity'], i['unit_price']) for i in r.data['order']['items']], [(3, '35000')])
        r = self.add(self.soup)
        self.assertEqual(r.data['order']['total_price'], '125000')
        r = self.add(self.soup, -1)
        self.assertEqual(r.data['order']['total_price'], '105000')
        for _ in range(3):
            r = self.add(self.plov, -1)
        self.assertIsNone(r.data['order'])
        self.assertFalse(Order.objects.filter(booking=self.booking).exists())
        self.assertEqual(self.add(self.plov, -1).status_code, 400)

    def test_limits_and_unavailable_dish(self):
        self.client.force_authenticate(self.waiter)
        self.assertEqual(self.add(self.plov, 50).status_code, 200)
        self.assertEqual(self.add(self.plov).status_code, 200)
        self.assertEqual(self.add(self.plov, 0).status_code, 400)
        self.soup.is_available = False
        self.soup.save()
        self.assertEqual(self.add(self.soup).status_code, 400)

    def test_only_todays_active_bookings(self):
        self.client.force_authenticate(self.waiter)
        other = Booking.objects.create(
            user=self.guest, table=self.table2, full_name='Vali', phone_number='+998901234568',
            telegram_username='vali_v1', guests_count=2, booking_date=future_day(),
            start_time='18:00', end_time='20:00', status=Booking.Status.CONFIRMED)
        ids = [b['id'] for b in self.client.get('/api/v1/waiter/bookings/').data]
        self.assertEqual(ids, [self.booking.id])
        r = self.client.post(f'/api/v1/waiter/bookings/{other.id}/items/', {'dish': self.plov.id, 'delta': 1}, format='json')
        self.assertEqual(r.status_code, 403)
        self.booking.status = Booking.Status.CANCELLED
        self.booking.save()
        self.assertEqual(self.add(self.plov).status_code, 403)

    def test_admin_creates_and_deletes_waiters(self):
        self.client.force_authenticate(self.admin)
        r = self.client.post('/api/v1/admin/waiters/', {'email': 'New@Example.com'})
        self.assertEqual(r.status_code, 201)
        u = User.objects.get(email='new@example.com')
        self.assertTrue(u.is_waiter and not u.is_staff and not u.has_usable_password())
        self.assertEqual(self.client.post('/api/v1/admin/waiters/', {'email': 'new@example.com'}).status_code, 400)
        self.assertEqual(len(self.client.get('/api/v1/admin/waiters/').data), 2)
        self.assertEqual(self.client.delete(f'/api/v1/admin/waiters/{u.id}/').status_code, 204)
        # the waiter endpoint never deletes non-waiters
        self.assertEqual(self.client.delete(f'/api/v1/admin/waiters/{self.guest.id}/').status_code, 404)

    def test_waiter_cannot_close_the_bill(self):
        self.client.force_authenticate(self.waiter)
        self.add(self.plov)
        self.assertEqual(self.client.post(f'/api/v1/waiter/bookings/{self.booking.id}/close/').status_code, 404)
        self.assertEqual(self.client.patch(f'/api/v1/admin/bookings/{self.booking.id}/', {'status': 'completed'}).status_code, 403)


class GuestEditCancelTests(BaseCase):
    def setUp(self):
        super().setUp()
        self.booking = Booking.objects.create(
            user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=future_day(),
            start_time='18:00', end_time='20:00', status=Booking.Status.CONFIRMED)
        self.url = f'/api/v1/bookings/{self.booking.id}/'
        self.client.force_authenticate(self.guest)

    def test_contact_edit_keeps_confirmed_status(self):
        r = self.client.patch(self.url, {'full_name': 'Ali V', 'comment': 'window'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['status'], 'confirmed')
        self.booking.refresh_from_db()
        self.assertEqual((self.booking.full_name, self.booking.comment), ('Ali V', 'window'))

    def test_moving_time_or_table_needs_confirmation_again(self):
        r = self.client.patch(self.url, {'start_time': '19:00', 'table': self.table2.id}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual((r.data['status'], r.data['table'], r.data['end_time']), ('pending', self.table2.id, '21:00:00'))

    def test_move_onto_taken_slot_is_409_and_too_many_guests_is_400(self):
        Booking.objects.create(
            user=self.admin, table=self.table2, full_name='Bob', phone_number='+998901234568',
            telegram_username='bob_bob', guests_count=2, booking_date=self.booking.booking_date,
            start_time='18:00', end_time='20:00')
        self.assertEqual(self.client.patch(self.url, {'table': self.table2.id}, format='json').status_code, 409)
        self.assertEqual(self.client.patch(self.url, {'guests_count': 9}, format='json').status_code, 400)

    def test_cannot_edit_someone_elses_or_a_cancelled_or_started_booking(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(self.url, {'comment': 'x'}, format='json').status_code, 404)
        self.client.force_authenticate(self.guest)
        self.booking.status = Booking.Status.CANCELLED
        self.booking.save()
        self.assertEqual(self.client.patch(self.url, {'comment': 'x'}, format='json').status_code, 400)
        self.assertEqual(self.client.post(self.url + 'cancel/').status_code, 403)
        started = Booking.objects.create(
            user=self.guest, table=self.table, full_name='Ali', phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=timezone.localdate(),
            start_time='00:00', end_time='02:00', status=Booking.Status.CONFIRMED)
        self.assertEqual(self.client.post(f'/api/v1/bookings/{started.id}/cancel/').status_code, 403)
        mine = {b['id']: b for b in self.client.get('/api/v1/bookings/mine/').data['results']}
        self.assertFalse(mine[started.id]['can_edit'])

    def test_cancel_frees_the_table(self):
        self.assertTrue(self.client.get('/api/v1/bookings/mine/').data['results'][0]['can_edit'])
        r = self.client.post(self.url + 'cancel/')
        self.assertEqual((r.status_code, r.data['status']), (200, 'cancelled'))
        self.client.force_authenticate(self.admin)
        again = self.client.post('/api/v1/admin/bookings/', {
            'full_name': 'Zed Zed', 'phone_number': '+998901112233', 'telegram_username': 'zed_zed',
            'guests_count': 2, 'booking_date': str(self.booking.booking_date), 'start_time': '18:00',
            'table': self.table.id}, format='json')
        self.assertEqual(again.status_code, 201)

    def test_editing_own_booking_does_not_block_its_own_table_in_availability(self):
        params = {'date': str(self.booking.booking_date), 'time': '18:00', 'guests': 2}
        taken = {t['id']: t['is_booked'] for t in self.client.get('/api/v1/tables/', params).data}
        self.assertTrue(taken[self.table.id])
        free = {t['id']: t['is_booked'] for t in
                self.client.get('/api/v1/tables/', {**params, 'exclude': self.booking.id}).data}
        self.assertFalse(free[self.table.id])


class WaiterCardTests(BaseCase):
    def test_admin_adds_and_edits_a_waiter(self):
        self.client.force_authenticate(self.admin)
        body = {'email': 'w@example.com', 'first_name': 'Ali', 'last_name': 'Valiyev',
                'work_days': [2, 0, 0], 'work_start': '10:00', 'work_end': '18:00', 'salary': 4000000}
        r = self.client.post('/api/v1/admin/waiters/', body, format='json')
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual((r.data['work_days'], r.data['salary']), ([0, 2], '4000000'))
        url = f"/api/v1/admin/waiters/{r.data['id']}/"
        r = self.client.patch(url, {'salary': 5000000, 'work_end': '20:00'}, format='json')
        self.assertEqual((r.status_code, r.data['salary'], r.data['work_end']), (200, '5000000', '20:00:00'))
        for bad in ({'email': 'other@example.com'}, {'work_end': '09:00'}, {'work_days': [7]}, {'salary': -1}):
            with self.subTest(bad=bad):
                self.assertEqual(self.client.patch(url, bad, format='json').status_code, 400)

    def test_only_admin_can_edit(self):
        waiter = User.objects.create_user('w@example.com', is_waiter=True)
        self.client.force_authenticate(waiter)
        r = self.client.patch(f'/api/v1/admin/waiters/{waiter.id}/', {'salary': 1}, format='json')
        self.assertEqual(r.status_code, 403)


class ClosedByTests(BaseCase):
    def setUp(self):
        super().setUp()
        self.w1 = User.objects.create_user('w1@example.com', 'pass12345', is_waiter=True)
        self.today = timezone.localdate()

    def make(self, amount, closer, status=Booking.Status.COMPLETED, name='Ali'):
        return Booking.objects.create(
            user=self.guest, table=self.table, full_name=name, phone_number='+998901234567',
            telegram_username='ali_v1', guests_count=2, booking_date=self.today, start_time='18:00',
            end_time='20:00', status=status, paid_amount=amount, closed_by=closer)

    def test_admin_completing_records_the_closer(self):
        booking = self.make(None, None, status=Booking.Status.CONFIRMED)
        self.client.force_authenticate(self.admin)
        self.client.patch(f'/api/v1/admin/bookings/{booking.id}/', {'status': 'completed', 'paid_amount': 5000}, format='json')
        booking.refresh_from_db()
        self.assertEqual(booking.closed_by, self.admin)


class DepositTests(BaseCase):
    """The admin calls the guest, the guest pays a deposit, only then the booking is confirmed."""

    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.guest)
        self.booking = self.client.post('/api/v1/bookings/', self.payload(), format='json').data['id']
        self.url = f'/api/v1/admin/bookings/{self.booking}/'
        self.client.force_authenticate(self.admin)

    def test_cannot_confirm_before_deposit(self):
        r = self.client.patch(self.url, {'status': 'confirmed'})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data['code'], 'deposit_required')
        self.assertEqual(Booking.objects.get(pk=self.booking).status, 'pending')

    def test_deposit_and_confirm_together_records_time(self):
        r = self.client.patch(self.url, {'status': 'confirmed', 'deposit_paid': 30000})
        self.assertEqual((r.status_code, r.data['status'], r.data['deposit_paid']), (200, 'confirmed', '30000'))
        self.assertIsNotNone(Booking.objects.get(pk=self.booking).deposit_paid_at)
        # The guest sees the paid deposit.
        self.client.force_authenticate(self.guest)
        mine = self.client.get('/api/v1/bookings/mine/').data['results'][0]
        self.assertEqual(mine['deposit_paid'], '30000')

    def test_zero_or_negative_deposit_is_rejected(self):
        for amount in (0, -100):
            self.assertEqual(self.client.patch(self.url, {'deposit_paid': amount}).status_code, 400)

    def test_deposit_can_be_turned_off_in_settings(self):
        self.assertEqual(self.client.get('/api/v1/settings/public/').data['deposit_amount'], '30000')
        self.client.patch('/api/v1/admin/settings/', {'deposit_amount': 0})
        r = self.client.patch(self.url, {'status': 'confirmed'})
        self.assertEqual(r.status_code, 200, r.data)

    def test_moved_booking_keeps_deposit_and_is_confirmed_again_without_new_one(self):
        self.client.patch(self.url, {'status': 'confirmed', 'deposit_paid': 30000})
        self.client.force_authenticate(self.guest)
        r = self.client.patch(f'/api/v1/bookings/{self.booking}/', {'start_time': '19:00'}, format='json')
        self.assertEqual((r.status_code, r.data['status'], r.data['deposit_paid']), (200, 'pending', '30000'))
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(self.url, {'status': 'confirmed'}).status_code, 200)

    def test_waiter_sees_the_deposit(self):
        self.client.patch(self.url, {'status': 'confirmed', 'deposit_paid': 30000})
        Booking.objects.filter(pk=self.booking).update(booking_date=timezone.localdate())
        waiter = User.objects.create_user('w@example.com', 'pass12345', is_waiter=True)
        self.client.force_authenticate(waiter)
        rows = self.client.get('/api/v1/waiter/bookings/').data
        self.assertEqual(rows[0]['deposit_paid'], '30000')
