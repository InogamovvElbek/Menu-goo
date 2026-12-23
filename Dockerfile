# MenuGo backend: Django REST API served by gunicorn (WSGI).
FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY manage.py ./
COPY root ./root
COPY apps ./apps
COPY templates ./templates
COPY docker/backend-entrypoint.sh /entrypoint.sh

# Static files for Django admin and the API docs (served by whitenoise).
RUN chmod +x /entrypoint.sh \
    && DJANGO_DEBUG=false DJANGO_SECRET_KEY=build-only python manage.py collectstatic --noinput \
    && useradd --system --uid 1000 --no-create-home menugo \
    && chown -R menugo /app

USER menugo
EXPOSE 8000
ENTRYPOINT ["/entrypoint.sh"]
CMD ["gunicorn", "root.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--timeout", "60"]
