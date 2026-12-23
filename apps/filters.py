from django.utils import timezone
from django_filters import rest_framework as filters

from .models import Booking


class BookingFilter(filters.FilterSet):
    date = filters.DateFilter(field_name='booking_date')
    upcoming = filters.BooleanFilter(method='filter_upcoming')
    has_order = filters.BooleanFilter(field_name='order', lookup_expr='isnull', exclude=True)

    class Meta:
        model = Booking
        fields = ['date', 'status', 'table', 'upcoming', 'has_order']

    def filter_upcoming(self, queryset, name, value):
        if value:
            return queryset.filter(booking_date__gte=timezone.localdate())
        return queryset
