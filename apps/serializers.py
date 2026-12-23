import re
from datetime import date as date_cls
from datetime import datetime, timedelta

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import APIException
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from . import services
from .models import (LANGS, Booking, Category, Dish, Order, OrderItem, RestaurantSettings, Table, User,)

PHONE_RE = re.compile(r'^\+998\d{9}$')
TG_RE = re.compile(r'^[A-Za-z0-9_]{5,32}$')
MAX_ACTIVE_BOOKINGS = 3


class Conflict(APIException):
    status_code = 409
    default_detail = "Bu stol hozirgina band qilindi. Boshqasini tanlang."
    default_code = 'conflict'


class DepositRequired(APIException):
    status_code = 400
    default_detail = {'detail': "Bronni tasdiqlashdan oldin zaklatni kiriting.", 'code': 'deposit_required'}
    default_code = 'deposit_required'


# ---------- Menu ----------

def request_lang(context):
    request = context.get('request')
    code = request.headers.get('Accept-Language', '')[:2].lower() if request else ''
    return code if code in LANGS else LANGS[0]


def clean_translations(value, allowed):
    if not isinstance(value, dict):
        raise serializers.ValidationError("Tillar bo'yicha ajratilgan obyekt yuborilishi kerak.")
    out = {}
    for lang, fields in value.items():
        if lang not in LANGS or not isinstance(fields, dict):
            raise serializers.ValidationError(f"Bu til qo'llab-quvvatlanmaydi: {lang}")
        texts = {k: str(v).strip() for k, v in fields.items() if k in allowed and str(v or '').strip()}
        if texts:
            out[lang] = texts
    return out


class LocalizedMixin:
    localized_fields = ()

    def to_representation(self, obj):
        data = super().to_representation(obj)
        lang = request_lang(self.context)
        for field in self.localized_fields:
            data[field] = obj.tr(field, lang)
        return data


class DishSerializer(serializers.ModelSerializer):
    class Meta:
        model = Dish
        fields = ['id', 'category', 'name', 'description', 'price', 'image', 'weight',
                  'is_available', 'order', 'translations', 'updated_at']
        read_only_fields = ['updated_at']

    def validate_translations(self, value):
        return clean_translations(value, ('name', 'description', 'weight'))


class PublicDishSerializer(LocalizedMixin, serializers.ModelSerializer):
    localized_fields = ('name', 'description', 'weight')

    class Meta:
        model = Dish
        fields = ['id', 'name', 'description', 'price', 'image', 'weight']


class MenuCategorySerializer(LocalizedMixin, serializers.ModelSerializer):
    localized_fields = ('name',)
    dishes = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'order', 'dishes']

    def get_dishes(self, obj) -> list:
        dishes = [d for d in obj.dishes.all() if d.is_available]
        return PublicDishSerializer(dishes, many=True, context=self.context).data


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'order', 'is_active', 'translations']

    def validate_translations(self, value):
        return clean_translations(value, ('name',))


# ---------- Tables / settings ----------

class TableSerializer(serializers.ModelSerializer):
    class Meta:
        model = Table
        fields = ['id', 'number', 'seats', 'floor', 'zone', 'pos_x', 'pos_y', 'shape', 'is_active']


class TableAvailabilitySerializer(serializers.ModelSerializer):
    is_booked = serializers.SerializerMethodField()
    is_suitable = serializers.SerializerMethodField()

    class Meta:
        model = Table
        fields = ['id', 'number', 'seats', 'floor', 'zone', 'pos_x', 'pos_y', 'shape',
                  'is_booked', 'is_suitable']

    def get_is_booked(self, obj) -> bool:
        return obj.id in self.context['booked_ids']

    def get_is_suitable(self, obj) -> bool:
        guests = self.context.get('guests')
        return guests is None or obj.seats >= guests


class PublicSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = RestaurantSettings
        fields = ['name', 'phone', 'address', 'opening_time', 'closing_time',
                  'booking_days_ahead', 'booking_duration_minutes', 'slot_step_minutes',
                  'floor_plan_image', 'deposit_amount']


class AdminSettingsSerializer(PublicSettingsSerializer):
    def validate(self, attrs):
        opening = attrs.get('opening_time', self.instance.opening_time)
        closing = attrs.get('closing_time', self.instance.closing_time)
        if opening >= closing:
            raise serializers.ValidationError("Ochilish vaqti yopilish vaqtidan oldin bolishi kerak.")
        return attrs


# ---------- Auth ----------

def tokens_for(user):
    from rest_framework_simplejwt.tokens import RefreshToken

    refresh = RefreshToken.for_user(user)
    return {'access': str(refresh.access_token), 'refresh': str(refresh)}


class GoogleLoginSerializer(serializers.Serializer):

    credential = serializers.CharField(help_text='Google ID token from Google Identity Services')

    def create(self, validated_data):
        email = services.google_email(validated_data['credential'])
        user = User.objects.filter(email__iexact=email).first() or User.objects.create_user(email)
        if not user.is_active:
            raise serializers.ValidationError("Bu hisob ochirib qoyilgan.")
        return {**tokens_for(user), 'is_staff': user.is_staff, 'is_waiter': user.is_waiter}


class StaffGoogleLoginSerializer(GoogleLoginSerializer):

    def has_role(self, user):
        raise NotImplementedError

    def create(self, validated_data):
        email = services.google_email(validated_data['credential'])
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is None or not self.has_role(user):
            raise serializers.ValidationError("Acces siza yoq.")
        return tokens_for(user)


class AdminGoogleLoginSerializer(StaffGoogleLoginSerializer):
    def has_role(self, user):
        return user.is_staff


class WaiterGoogleLoginSerializer(StaffGoogleLoginSerializer):
    def has_role(self, user):
        return user.is_waiter or user.is_staff


class AdminTokenSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        if not self.user.is_staff:
            raise serializers.ValidationError("Email yoki parol noto'g'ri, yoki bu hisob administrator emas.")
        return data


class AdminWaiterSerializer(serializers.ModelSerializer):

    email = serializers.EmailField()
    work_days = serializers.ListField(child=serializers.IntegerField(min_value=0, max_value=6), required=False)

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'work_days', 'work_start', 'work_end', 'salary']

    def validate_email(self, value):
        value = value.lower()
        if self.instance:
            if value != self.instance.email.lower():
                raise serializers.ValidationError("Emailni o'zgartirib bo'lmaydi.")
            return self.instance.email
        if User.objects.filter(Q(is_staff=True) | Q(is_waiter=True), email__iexact=value).exists():
            raise serializers.ValidationError("Bu email allaqachon xodim sifatida qo'shilgan.")
        return value

    def validate_work_days(self, value):
        return sorted(set(value))

    def validate(self, attrs):
        start = attrs.get('work_start', getattr(self.instance, 'work_start', None))
        end = attrs.get('work_end', getattr(self.instance, 'work_end', None))
        if start and end and start >= end:
            raise serializers.ValidationError("Ish boshlanishi tugashidan oldin bo'lishi kerak.")
        return attrs

    def create(self, validated_data):
        email = validated_data.pop('email')
        user = User.objects.filter(email__iexact=email).first() or User.objects.create_user(email)
        user.is_waiter = True
        for field, value in validated_data.items():
            setattr(user, field, value)
        user.save()
        return user


# ---------- Orders ----------

class DishNameMixin:
    def to_representation(self, obj):
        data = super().to_representation(obj)
        data['dish_name'] = obj.dish.tr('name', request_lang(self.context))
        return data


class RevenueDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    total = serializers.IntegerField()
    count = serializers.IntegerField()


class RevenueSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    total = serializers.IntegerField()
    count = serializers.IntegerField()
    average = serializers.IntegerField()
    today = RevenueDaySerializer()
    days = RevenueDaySerializer(many=True)


class AdminOrderItemSerializer(DishNameMixin, serializers.ModelSerializer):
    dish_name = serializers.CharField(source='dish.name', read_only=True)

    class Meta:
        model = OrderItem
        fields = ['id', 'dish', 'dish_name', 'quantity', 'unit_price']


class AdminOrderSerializer(serializers.ModelSerializer):
    items = AdminOrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = ['id', 'comment', 'total_price', 'items', 'updated_at']


# ---------- Bookings ----------

class BookingValidationMixin:

    def validate_phone_number(self, value):
        digits = re.sub(r'[\s\-()]', '', value)
        if not PHONE_RE.match(digits):
            raise serializers.ValidationError("Raqamni +998 XX XXX XX XX ko'rinishida kiriting.")
        return digits

    def validate_telegram_username(self, value):
        value = value.lstrip('@')
        if not TG_RE.match(value):
            raise serializers.ValidationError(
                "5 dan 32 tagacha belgi: harf, raqam va pastki chiziq.")
        return value

    def validate_full_name(self, value):
        value = value.strip()
        if not 2 <= len(value) <= 100:
            raise serializers.ValidationError("Ism 2 dan 100 tagacha belgidan iborat bo'lishi kerak.")
        return value

    def validate_comment(self, value):
        if len(value) > 300:
            raise serializers.ValidationError("Ko'pi bilan 300 ta belgi.")
        return value

    def validate_table(self, table):
        if not table.is_active:
            raise serializers.ValidationError("Bu stol hozir mavjud emas.")
        return table

    def check_slot(self, attrs, enforce_window=True):
        cfg = RestaurantSettings.load()
        day, start = attrs['booking_date'], attrs['start_time']
        if enforce_window:
            today = timezone.localdate()
            if not today <= day <= today + timedelta(days=cfg.booking_days_ahead):
                raise serializers.ValidationError(
                    {'booking_date': f"Bugundan boshlab {cfg.booking_days_ahead} kun oldinga bron qilish mumkin."})
            if day == today and start <= timezone.localtime().time():
                raise serializers.ValidationError({'start_time': "Bu vaqt o'tib ketgan."})
        end = services.add_minutes(start, cfg.booking_duration_minutes)
        if start < cfg.opening_time or end > cfg.closing_time or end <= start:
            raise serializers.ValidationError(
                {'start_time': f"Ish vaqti {cfg.opening_time:%H:%M}-{cfg.closing_time:%H:%M}, "
                               f"bron {cfg.booking_duration_minutes} daqiqa davom etadi."})
        minutes = (datetime.combine(date_cls.min, start) - datetime.combine(date_cls.min, cfg.opening_time)).seconds // 60
        if minutes % cfg.slot_step_minutes or start.second:
            raise serializers.ValidationError(
                {'start_time': f"Vaqt {cfg.slot_step_minutes} daqiqalik oraliqda tanlanishi kerak."})
        if attrs['guests_count'] > attrs['table'].seats:
            raise serializers.ValidationError(
                {'guests_count': f"Bu stol {attrs['table'].seats} kishilik."})
        return end


class BookingCreateSerializer(BookingValidationMixin, serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)

    class Meta:
        model = Booking
        fields = ['id', 'email', 'full_name', 'phone_number', 'telegram_username', 'guests_count',
                  'booking_date', 'start_time', 'end_time', 'table', 'comment', 'status', 'created_at']
        read_only_fields = ['id', 'end_time', 'status', 'created_at']

    def validate(self, attrs):
        attrs['end_time'] = self.check_slot(attrs)
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = self.context['request'].user
        active = Booking.objects.select_for_update().filter(
            user=user, status__in=Booking.ACTIVE_STATUSES,
            booking_date__gte=timezone.localdate()).count()
        if active >= MAX_ACTIVE_BOOKINGS:
            raise serializers.ValidationError(
                f"Bir vaqtda ko'pi bilan {MAX_ACTIVE_BOOKINGS} ta faol broningiz bo'lishi mumkin.")
        table = Table.objects.select_for_update().get(pk=validated_data['table'].pk)
        if table.id in services.booked_table_ids(
                validated_data['booking_date'], validated_data['start_time'], validated_data['end_time']):
            raise Conflict()
        return Booking.objects.create(user=user, **validated_data)


class MyBookingSerializer(serializers.ModelSerializer):
    table_number = serializers.IntegerField(source='table.number', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    can_edit = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = ['id', 'table', 'table_number', 'full_name', 'phone_number', 'telegram_username',
                  'guests_count', 'booking_date', 'start_time', 'end_time', 'status', 'status_label',
                  'can_edit', 'comment', 'deposit_paid']

    def get_can_edit(self, obj) -> bool:
        return is_guest_editable(obj)


def booking_start(booking):
    return timezone.make_aware(datetime.combine(booking.booking_date, booking.start_time))


def is_guest_editable(booking) -> bool:
    return booking.status in Booking.ACTIVE_STATUSES and timezone.now() < booking_start(booking)


class MyBookingUpdateSerializer(BookingValidationMixin, serializers.ModelSerializer):

    class Meta:
        model = Booking
        fields = ['full_name', 'phone_number', 'telegram_username', 'guests_count',
                  'booking_date', 'start_time', 'table', 'comment']

    def validate(self, attrs):
        booking = self.instance
        if not is_guest_editable(booking):
            raise serializers.ValidationError("Bu bronni endi o'zgartirib bo'lmaydi.")
        full = {key: attrs.get(key, getattr(booking, key))
                for key in ('booking_date', 'start_time', 'table', 'guests_count')}
        moved = any(full[k] != getattr(booking, k) for k in ('booking_date', 'start_time', 'table'))
        if moved or full['guests_count'] != booking.guests_count:
            attrs['end_time'] = self.check_slot(full)
        return attrs

    @transaction.atomic
    def update(self, instance, validated_data):
        moved = any(k in validated_data and validated_data[k] != getattr(instance, k)
                    for k in ('booking_date', 'start_time', 'table'))
        if moved:
            table = Table.objects.select_for_update().get(pk=validated_data.get('table', instance.table).pk)
            if table.id in services.booked_table_ids(
                    validated_data.get('booking_date', instance.booking_date),
                    validated_data.get('start_time', instance.start_time),
                    validated_data['end_time'], exclude_booking=instance):
                raise Conflict()
            if instance.status == Booking.Status.CONFIRMED:
                validated_data['status'] = Booking.Status.PENDING
        return super().update(instance, validated_data)


class AdminBookingSerializer(BookingValidationMixin, serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    user_email = serializers.EmailField(write_only=True, required=False,
                                        help_text='For hand-made bookings; defaults to the admin.')
    order = AdminOrderSerializer(read_only=True)
    table_number = serializers.IntegerField(source='table.number', read_only=True)

    class Meta:
        model = Booking
        fields = ['id', 'email', 'user_email', 'full_name', 'phone_number', 'telegram_username',
                  'guests_count', 'booking_date', 'start_time', 'end_time', 'table', 'table_number',
                  'status', 'comment', 'admin_note', 'paid_amount', 'deposit_paid', 'deposit_paid_at',
                  'order', 'created_at', 'updated_at']
        read_only_fields = ['id', 'end_time', 'deposit_paid_at', 'created_at', 'updated_at']

    def validate_deposit_paid(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Zaklat 0 dan katta bo'lishi kerak.")
        return value

    def validate(self, attrs):
        if self.instance is None:
            attrs['end_time'] = self.check_slot(attrs, enforce_window=False)
        else:
            for key in ('full_name', 'phone_number', 'telegram_username', 'guests_count',
                        'booking_date', 'start_time', 'table', 'comment'):
                if key in attrs and attrs[key] != getattr(self.instance, key):
                    raise serializers.ValidationError(
                        f"Bu yerda {key} maydonini o'zgartirib bo'lmaydi. Faqat holat, izoh, to'lov va zaklatni o'zgartirish mumkin.")
        if 'deposit_paid' in attrs and attrs['deposit_paid'] != getattr(self.instance, 'deposit_paid', None):
            attrs['deposit_paid_at'] = timezone.now() if attrs['deposit_paid'] is not None else None
        confirming = (attrs.get('status') == Booking.Status.CONFIRMED
                      and getattr(self.instance, 'status', None) != Booking.Status.CONFIRMED)
        deposit = attrs.get('deposit_paid', getattr(self.instance, 'deposit_paid', None))
        if confirming and deposit is None and RestaurantSettings.load().deposit_amount > 0:
            raise DepositRequired()
        completing = attrs.get('status', getattr(self.instance, 'status', None)) == Booking.Status.COMPLETED
        if completing and attrs.get('paid_amount', getattr(self.instance, 'paid_amount', None)) is None:
            order = getattr(self.instance, 'order', None) if self.instance else None
            attrs['paid_amount'] = order.total_price if order else 0
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        email = validated_data.pop('user_email', None)
        user = (User.objects.get_or_create(email=email.lower())[0]
                if email else self.context['request'].user)
        Table.objects.select_for_update().get(pk=validated_data['table'].pk)
        if validated_data.get('status', Booking.Status.PENDING) in Booking.ACTIVE_STATUSES and \
                validated_data['table'].id in services.booked_table_ids(
                    validated_data['booking_date'], validated_data['start_time'], validated_data['end_time']):
            raise Conflict()
        return Booking.objects.create(user=user, **validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        reactivating = (validated_data.get('status') in Booking.ACTIVE_STATUSES
                        and instance.status not in Booking.ACTIVE_STATUSES)
        if reactivating:
            Table.objects.select_for_update().get(pk=instance.table_id)
            if instance.table_id in services.booked_table_ids(
                    instance.booking_date, instance.start_time, instance.end_time, exclude_booking=instance):
                raise Conflict({'detail': "Bu stol shu vaqtga boshqa mehmon tomonidan band qilingan.",
                                'code': 'slot_taken'})
        if validated_data.get('status') == Booking.Status.COMPLETED and instance.status != Booking.Status.COMPLETED:
            validated_data['closed_by'] = self.context['request'].user
        return super().update(instance, validated_data)


# ---------- Waiter ----------

MAX_DISH_QUANTITY = 50


class WaiterBookingSerializer(serializers.ModelSerializer):
    table_number = serializers.IntegerField(source='table.number', read_only=True)
    table_floor = serializers.IntegerField(source='table.floor', read_only=True)
    order = AdminOrderSerializer(read_only=True)

    class Meta:
        model = Booking
        fields = ['id', 'full_name', 'guests_count', 'booking_date', 'start_time', 'end_time', 'status',
                  'comment', 'table_number', 'table_floor', 'paid_amount', 'deposit_paid', 'order']


class WaiterItemSerializer(serializers.Serializer):
    dish = serializers.PrimaryKeyRelatedField(queryset=Dish.objects.all())
    delta = serializers.IntegerField(min_value=-MAX_DISH_QUANTITY, max_value=MAX_DISH_QUANTITY)

    def validate_delta(self, value):
        if value == 0:
            raise serializers.ValidationError("Son 0 bo'lmasligi kerak.")
        return value
