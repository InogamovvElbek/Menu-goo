from datetime import time

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError('Email is required')
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault('is_staff', False)
        extra.setdefault('is_superuser', False)
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault('is_staff', True)
        extra.setdefault('is_superuser', True)
        return self._create(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField(unique=True)
    is_staff = models.BooleanField(default=False)
    is_waiter = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=timezone.now)
    # Staff card, filled in by the admin for waiters.
    first_name = models.CharField(max_length=50, blank=True)
    last_name = models.CharField(max_length=50, blank=True)
    salary = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True,
                                 validators=[MinValueValidator(0)])
    work_days = models.JSONField(default=list, blank=True)
    work_start = models.TimeField(null=True, blank=True)
    work_end = models.TimeField(null=True, blank=True)

    USERNAME_FIELD = 'email'
    objects = UserManager()

    def __str__(self):
        return self.email


LANGS = ('uz', 'ru', 'en')


class Translatable(models.Model):
    translations = models.JSONField(default=dict, blank=True)

    class Meta:
        abstract = True

    def tr(self, field, lang):
        return (self.translations or {}).get(lang, {}).get(field) or getattr(self, field)


class Category(Translatable):
    name = models.CharField(max_length=100)
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name_plural = 'categories'

    def __str__(self):
        return self.name


class Dish(Translatable):
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='dishes')
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=0)
    image = models.ImageField(upload_to='dishes/', blank=True, null=True)
    weight = models.CharField(max_length=50, blank=True)
    is_available = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name_plural = 'dishes'

    def __str__(self):
        return self.name


class Table(models.Model):
    class Shape(models.TextChoices):
        ROUND = 'round', 'Round'
        SQUARE = 'square', 'Square'
        RECTANGLE = 'rectangle', 'Rectangle'

    number = models.PositiveIntegerField(unique=True)
    seats = models.PositiveIntegerField()
    floor = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1), MaxValueValidator(20)])
    zone = models.CharField(max_length=50, blank=True)
    pos_x = models.FloatField(default=0, validators=[MinValueValidator(0), MaxValueValidator(100)])
    pos_y = models.FloatField(default=0, validators=[MinValueValidator(0), MaxValueValidator(100)])
    shape = models.CharField(max_length=10, choices=Shape.choices, default=Shape.SQUARE)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['floor', 'number']

    def __str__(self):
        return f'Table {self.number}'


class Booking(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        CONFIRMED = 'confirmed', 'Will come'
        CANCELLED = 'cancelled', 'Cancelled'
        COMPLETED = 'completed', 'Completed'
        NO_SHOW = 'no_show', 'No show'

    ACTIVE_STATUSES = (Status.PENDING, Status.CONFIRMED)

    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name='bookings')
    table = models.ForeignKey(Table, on_delete=models.PROTECT, related_name='bookings')
    full_name = models.CharField(max_length=100)
    phone_number = models.CharField(max_length=20)
    telegram_username = models.CharField(max_length=32)
    guests_count = models.PositiveIntegerField()
    booking_date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    comment = models.TextField(blank=True, max_length=300)
    admin_note = models.TextField(blank=True)
    paid_amount = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True,
                                      validators=[MinValueValidator(0)])
    closed_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL,
                                  related_name='closed_bookings')
    deposit_paid = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True,
                                       validators=[MinValueValidator(0)])
    deposit_paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['booking_date', 'start_time']
        indexes = [models.Index(fields=['table', 'booking_date', 'status'])]

    def __str__(self):
        return f'#{self.pk} table {self.table_id} {self.booking_date} {self.start_time}'


class Order(models.Model):
    booking = models.OneToOneField(Booking, on_delete=models.CASCADE, related_name='order')
    comment = models.TextField(blank=True)
    total_price = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    dish = models.ForeignKey(Dish, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(max_digits=10, decimal_places=0)


class RestaurantSettings(models.Model):

    name = models.CharField(max_length=100, default='MenuGo')
    phone = models.CharField(max_length=20, blank=True)
    address = models.CharField(max_length=255, blank=True)
    opening_time = models.TimeField(default=time(10, 0))
    closing_time = models.TimeField(default=time(23, 0))
    booking_days_ahead = models.PositiveIntegerField(default=4)
    booking_duration_minutes = models.PositiveIntegerField(default=120)
    slot_step_minutes = models.PositiveIntegerField(default=30)
    deposit_amount = models.DecimalField(max_digits=12, decimal_places=0, default=30000,
                                         validators=[MinValueValidator(0)])
    floor_plan_image = models.ImageField(upload_to='floor/', blank=True, null=True)

    class Meta:
        verbose_name_plural = 'restaurant settings'

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)


