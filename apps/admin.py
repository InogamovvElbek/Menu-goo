from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import (
    Booking, Category, Dish, Order, OrderItem, RestaurantSettings, Table, User,
)


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    ordering = ['email']
    list_display = ['email', 'is_staff', 'is_waiter', 'date_joined']
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_waiter', 'is_superuser', 'groups', 'user_permissions')}),
    )
    add_fieldsets = ((None, {'classes': ('wide',), 'fields': ('email', 'password1', 'password2', 'is_staff')}),)
    search_fields = ['email']


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    inlines = [OrderItemInline]


admin.site.register([Category, Dish, Table, Booking, RestaurantSettings])
