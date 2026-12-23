#!/bin/sh
set -e

python manage.py migrate --noinput

# Demo menu and tables, only into an empty database.
python manage.py shell -c "
from django.core.management import call_command
from apps.models import Dish
if not Dish.objects.exists():
    call_command('seed')
"

# Admin account, from the environment (the free plan has no server shell). An existing account
# with this email (e.g. one first created by signing in as a guest) is made an admin.
if [ -n "$DJANGO_SUPERUSER_EMAIL" ]; then
  python manage.py shell -c "
import os
from apps.models import User
email = os.environ['DJANGO_SUPERUSER_EMAIL'].strip()
user = User.objects.filter(email__iexact=email).first()
if user is None:
    User.objects.create_superuser(email=email, password=os.environ.get('DJANGO_SUPERUSER_PASSWORD') or None)
elif not (user.is_staff and user.is_superuser):
    user.is_staff = user.is_superuser = True
    user.save(update_fields=['is_staff', 'is_superuser'])
"
fi

exec gunicorn root.wsgi:application --bind "0.0.0.0:${PORT:-10000}" --workers 2 --threads 4 --timeout 60
