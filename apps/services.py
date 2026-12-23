from datetime import datetime, timedelta

from django.conf import settings
from google.auth.transport import requests as g_requests
from google.oauth2 import id_token
from rest_framework.exceptions import ValidationError

from .models import Booking

def add_minutes(t, minutes):
    return (datetime.combine(datetime.today(), t) + timedelta(minutes=minutes)).time()


def booked_table_ids(date, start, end, exclude_booking=None):
    qs = Booking.objects.filter(
        booking_date=date,
        status__in=Booking.ACTIVE_STATUSES,
        start_time__lt=end,
        end_time__gt=start,
    )
    if exclude_booking is not None:
        qs = qs.exclude(pk=exclude_booking.pk)
    return set(qs.values_list('table_id', flat=True))


def google_email(credential):
    """Verify a Google ID token and return its email in lower case."""
    if not settings.GOOGLE_CLIENT_ID:
        raise ValidationError("Google orqali kirish sozlanmagan.")
    try:
        info = id_token.verify_oauth2_token(credential, g_requests.Request(), settings.GOOGLE_CLIENT_ID)
    except ValueError:
        raise ValidationError({'credential': "Google token yaroqsiz."})
    if not info.get('email_verified'):
        raise ValidationError({'credential': "Google hisobingizdagi email tasdiqlanmagan."})
    return info['email'].lower()
