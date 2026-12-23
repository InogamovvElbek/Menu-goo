from datetime import datetime, timedelta

from django.db import transaction

from django.db.models import Count, DecimalField, Prefetch, ProtectedError, Q, Sum, Value
from django.db.models.functions import Coalesce, Greatest, TruncDate
from drf_spectacular.utils import OpenApiParameter, extend_schema
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import (CreateAPIView, ListAPIView, ListCreateAPIView, RetrieveAPIView, RetrieveUpdateAPIView, RetrieveUpdateDestroyAPIView)
from rest_framework.permissions import AllowAny, BasePermission, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView

from . import serializers as s
from .filters import BookingFilter
from .models import (Booking, Category, Dish, Order, OrderItem, RestaurantSettings, Table,
                     User)
from .services import add_minutes, booked_table_ids



class MenuView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = s.MenuCategorySerializer
    pagination_class = None

    def get_queryset(self):
        dishes = Dish.objects.filter(is_available=True)
        return Category.objects.filter(is_active=True).prefetch_related(
            Prefetch('dishes', queryset=dishes))


class PublicSettingsView(RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = s.PublicSettingsSerializer

    def get_object(self):
        return RestaurantSettings.load()


class TableAvailabilityView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = s.TableAvailabilitySerializer
    pagination_class = None
    queryset = Table.objects.filter(is_active=True)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        params = self.request.query_params
        booked, guests = set(), None
        try:
            if params.get('guests'):
                guests = int(params['guests'])
            if params.get('date') and params.get('time'):
                day = datetime.strptime(params['date'], '%Y-%m-%d').date()
                start = datetime.strptime(params['time'], '%H:%M').time()
                cfg = RestaurantSettings.load()
                end = add_minutes(start, cfg.booking_duration_minutes)
                own = None
                user = self.request.user
                if params.get('exclude') and user.is_authenticated:
                    own = Booking.objects.filter(pk=int(params['exclude']), user=user).first()
                booked = booked_table_ids(day, start, end, exclude_booking=own)
        except ValueError:
            raise ValidationError("err.")
        ctx.update(booked_ids=booked, guests=guests)
        return ctx


# ---------------- Kirish (bn google) ----------------

class GoogleLoginView(CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = s.GoogleLoginSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.save())


class AdminGoogleLoginView(GoogleLoginView):
    serializer_class = s.AdminGoogleLoginSerializer


class WaiterGoogleLoginView(GoogleLoginView):
    serializer_class = s.WaiterGoogleLoginSerializer


class AdminLoginView(TokenObtainPairView):
    serializer_class = s.AdminTokenSerializer


# ---------------- mehmon bronlari royxhati ----------------

class BookingCreateView(CreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = s.BookingCreateSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'booking'


class MyBookingsView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = s.MyBookingSerializer

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Booking.objects.none()
        return (Booking.objects.filter(user=self.request.user)
                .select_related('table', 'order').order_by('-booking_date', '-start_time'))


class MyBookingDetailView(RetrieveUpdateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = s.MyBookingUpdateSerializer
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Booking.objects.none()
        return Booking.objects.filter(user=self.request.user).select_related('table', 'order')

    def update(self, request, *args, **kwargs):
        booking = self.get_object()
        serializer = self.get_serializer(booking, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        booking = self.get_queryset().get(pk=booking.pk)
        return Response(s.MyBookingSerializer(booking).data)

    def retrieve(self, request, *args, **kwargs):
        return Response(s.MyBookingSerializer(self.get_object()).data)


class MyBookingCancelView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses=s.MyBookingSerializer)
    def post(self, request, pk):
        with transaction.atomic():
            booking = get_object_or_404(Booking.objects.select_for_update(of=('self',)), pk=pk, user=request.user)
            if not s.is_guest_editable(booking):
                raise PermissionDenied("Bu bronni endi bekor qilib bolmaydi.")
            booking.status = Booking.Status.CANCELLED
            booking.save(update_fields=['status', 'updated_at'])
        booking = Booking.objects.select_related('table', 'order').get(pk=pk)
        return Response(s.MyBookingSerializer(booking).data)


# ---------------- Admin ----------------

class AdminMixin:
    permission_classes = [IsAdminUser]


class ProtectedDeleteMixin:
    protected_code = 'in_use'

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({'detail': self.protected_detail, 'code': self.protected_code},
                            status=status.HTTP_409_CONFLICT)


class AdminCategoryListCreateView(AdminMixin, ListCreateAPIView):
    queryset = Category.objects.all()
    serializer_class = s.CategorySerializer


class AdminCategoryDetailView(ProtectedDeleteMixin, AdminMixin, RetrieveUpdateDestroyAPIView):
    protected_code = 'category_in_use'
    protected_detail = "Bu bolimdagi taomlar buyurtmalarda bor"
    queryset = Category.objects.all()
    serializer_class = s.CategorySerializer


class AdminDishListCreateView(AdminMixin, ListCreateAPIView):
    queryset = Dish.objects.select_related('category')
    serializer_class = s.DishSerializer
    filterset_fields = ['category', 'is_available']
    search_fields = ['name']


class AdminDishDetailView(ProtectedDeleteMixin, AdminMixin, RetrieveUpdateDestroyAPIView):
    protected_code = 'dish_in_use'
    protected_detail = "Bu taom buyurtmalarda bor."
    queryset = Dish.objects.all()
    serializer_class = s.DishSerializer


class AdminTableListCreateView(AdminMixin, ListCreateAPIView):
    queryset = Table.objects.all()
    serializer_class = s.TableSerializer


class AdminTableDetailView(ProtectedDeleteMixin, AdminMixin, RetrieveUpdateDestroyAPIView):
    protected_code = 'table_in_use'
    protected_detail = "Bu stolga bron qilingan"
    queryset = Table.objects.all()
    serializer_class = s.TableSerializer


class AdminBookingListCreateView(AdminMixin, ListCreateAPIView):
    serializer_class = s.AdminBookingSerializer
    filterset_class = BookingFilter
    search_fields = ['full_name', 'user__email', 'phone_number', 'telegram_username']

    def get_queryset(self):
        qs = Booking.objects.select_related('user', 'table', 'order').prefetch_related('order__items__dish')
        params = self.request.query_params

        if not any(k in params for k in ('date', 'upcoming', 'search', 'status')):
            qs = qs.filter(booking_date__gte=timezone.localdate())
        if not params.get('status'):
            qs = qs.exclude(status=Booking.Status.CANCELLED)
        return qs.order_by('booking_date', 'start_time')


class AdminBookingDetailView(AdminMixin, RetrieveUpdateAPIView):
    queryset = Booking.objects.select_related('user', 'table', 'order').prefetch_related('order__items__dish')
    serializer_class = s.AdminBookingSerializer
    http_method_names = ['get', 'patch', 'head', 'options']


class DateRangeMixin:

    MAX_DAYS = 366

    def date_range(self):
        today = timezone.localdate()
        try:
            date_to = self._date('date_to') or today
            date_from = self._date('date_from') or date_to - timedelta(days=29)
        except ValueError:
            raise ValidationError("Sanalar YYYY-MM-DD ko'rinishida bo'lishi kerak.")
        if date_from > date_to:
            raise ValidationError("Boshlanish sanasi tugash sanasidan keyin bo'lmasligi kerak.")
        if (date_to - date_from).days >= self.MAX_DAYS:
            raise ValidationError(f"Kopi bilan {self.MAX_DAYS} kunlik oraliqni tanlash mumkin.")
        return date_from, date_to

    def _date(self, key):
        raw = self.request.query_params.get(key)
        return datetime.strptime(raw, '%Y-%m-%d').date() if raw else None


RANGE_PARAMS = [
    OpenApiParameter('date_from', str, description='YYYY-MM-DD,29 kun olcin'),
    OpenApiParameter('date_to', str, description='YYYY-MM-DD, default: today'),
]

ZERO = Value(0, output_field=DecimalField(max_digits=14, decimal_places=0))
BILL = Greatest(Coalesce('paid_amount', ZERO), Coalesce('deposit_paid', ZERO))
REST = BILL - Coalesce('deposit_paid', ZERO)


def revenue_days(date_from, date_to):
    deposits = (Booking.objects.filter(deposit_paid__isnull=False)
                .annotate(day=Coalesce(TruncDate('deposit_paid_at'), 'booking_date'))
                .filter(day__range=(date_from, date_to))
                .values('day').annotate(total=Sum('deposit_paid')).order_by())
    visits = (Booking.objects.filter(status=Booking.Status.COMPLETED, booking_date__range=(date_from, date_to))
              .values('booking_date').annotate(rest=Sum(REST), bills=Sum(BILL), count=Count('id')).order_by())
    received = {r['day']: r['total'] for r in deposits}
    visited = {r['booking_date']: r for r in visits}
    days = []
    for i in range((date_to - date_from).days + 1):
        d = date_from + timedelta(days=i)
        v = visited.get(d, {'rest': 0, 'bills': 0, 'count': 0})
        days.append({'date': d, 'total': int(received.get(d, 0) + v['rest']), 'count': v['count'],
                     'visits_total': int(v['bills'])})
    return days


class AdminRevenueView(DateRangeMixin, AdminMixin, APIView):

    @extend_schema(parameters=RANGE_PARAMS, responses=s.RevenueSerializer)
    def get(self, request):
        today = timezone.localdate()
        date_from, date_to = self.date_range()
        days = revenue_days(date_from, date_to)
        total = sum(d['total'] for d in days)
        count = sum(d['count'] for d in days)
        t = revenue_days(today, today)[0]
        data = {
            'date_from': date_from, 'date_to': date_to, 'total': total, 'count': count,
            'average': round(sum(d['visits_total'] for d in days) / count) if count else 0,
            'today': {'date': today, 'total': t['total'], 'count': t['count']},
            'days': days,
        }
        return Response(s.RevenueSerializer(data).data)


class AdminSettingsView(AdminMixin, RetrieveUpdateAPIView):
    serializer_class = s.AdminSettingsSerializer
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_object(self):
        return RestaurantSettings.load()


class AdminWaiterListCreateView(AdminMixin, ListCreateAPIView):
    queryset = User.objects.filter(is_waiter=True).order_by('email')
    serializer_class = s.AdminWaiterSerializer
    pagination_class = None


class AdminWaiterDetailView(AdminMixin, RetrieveUpdateDestroyAPIView):
    queryset = User.objects.filter(is_waiter=True)
    serializer_class = s.AdminWaiterSerializer
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def perform_destroy(self, user):

        if user.is_staff or user.bookings.exists() or user.closed_bookings.exists():
            user.is_waiter = False
            user.save(update_fields=['is_waiter'])
        else:
            user.delete()


#  Ofitsant check qilish functioni  

class IsWaiter(BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and (u.is_waiter or u.is_staff))


WAITER_STATUSES = (Booking.Status.PENDING, Booking.Status.CONFIRMED)


def waiter_bookings():
    return (Booking.objects.filter(booking_date=timezone.localdate(), status__in=WAITER_STATUSES)
            .select_related('table', 'order').prefetch_related('order__items__dish'))


class WaiterBookingsView(ListAPIView):

    permission_classes = [IsWaiter]
    serializer_class = s.WaiterBookingSerializer
    pagination_class = None

    def get_queryset(self):
        return waiter_bookings().order_by('start_time', 'table__number')


# ofitsant zakaz qoshaishga ga

class WaiterOrderItemView(CreateAPIView):
    permission_classes = [IsWaiter]
    serializer_class = s.WaiterItemSerializer
    queryset = Booking.objects.all()

    @extend_schema(responses=s.WaiterBookingSerializer)
    def post(self, request, *args, **kwargs):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        dish = data.validated_data['dish']
        delta = data.validated_data['delta']

        with transaction.atomic():
            booking = self.get_object()         
            if booking.booking_date != timezone.localdate() or booking.status not in WAITER_STATUSES:
                raise PermissionDenied("Faqat bugungi faol bronlarning buyurtmasini ozgartirish mumkin.")

            order, _ = Order.objects.get_or_create(booking=booking)
            item = order.items.filter(dish=dish).first()
            if item is None:
                if delta < 0:
                    raise ValidationError({'dish': "Bu taom buyurtmada yoq."})
                if not dish.is_available:
                    raise ValidationError({'dish': "Bu taom hozir mavjud emas."})
                item = OrderItem(order=order, dish=dish, quantity=0, unit_price=dish.price)

            item.quantity += delta
            if item.quantity > 0:
                item.save()
            elif item.pk:
                item.delete()

            items = list(order.items.all())
            if items:
                order.total_price = sum(i.unit_price * i.quantity for i in items)
                order.save(update_fields=['total_price', 'updated_at'])
            else:
                order.delete()

        booking = waiter_bookings().get(pk=booking.pk)
        context = self.get_serializer_context()
        return Response(s.WaiterBookingSerializer(booking, context=context).data)
