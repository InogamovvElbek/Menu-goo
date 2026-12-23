from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import FileResponse, JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

def health(request):
    # No database access: used by the host's health check and uptime pings.
    return JsonResponse({'status': 'ok'})


def spa(request):
    return FileResponse(open(f'{settings.FRONTEND_DIR}/index.html', 'rb'), content_type='text/html')


urlpatterns = [
    path('api/v1/health/', health),
    path('django-admin/', admin.site.urls),
    path('api/v1/', include('apps.urls')),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

if settings.SERVE_MEDIA:
    urlpatterns.append(re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}))
if settings.FRONTEND_DIR:
    # Every other path is a React route.
    urlpatterns.append(re_path(r'^(?!(?:api|django-admin)(?:/|$)|static/|media/)', spa))
