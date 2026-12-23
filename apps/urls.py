from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views as v

urlpatterns = [
    # User pagei
    path('menu/', v.MenuView.as_view()),
    path('tables/', v.TableAvailabilityView.as_view()),
    path('settings/public/', v.PublicSettingsView.as_view()),
    path('auth/google/', v.GoogleLoginView.as_view()),
    path('auth/refresh/', TokenRefreshView.as_view()),
    # Mehmon
    path('bookings/', v.BookingCreateView.as_view()),
    path('bookings/mine/', v.MyBookingsView.as_view()),
    path('bookings/<int:pk>/', v.MyBookingDetailView.as_view()),
    path('bookings/<int:pk>/cancel/', v.MyBookingCancelView.as_view()),
    # Admin page
    path('auth/login/', v.AdminLoginView.as_view()),
    path('auth/google/admin/', v.AdminGoogleLoginView.as_view()),
    path('admin/categories/', v.AdminCategoryListCreateView.as_view()),
    path('admin/categories/<int:pk>/', v.AdminCategoryDetailView.as_view()),
    path('admin/dishes/', v.AdminDishListCreateView.as_view()),
    path('admin/dishes/<int:pk>/', v.AdminDishDetailView.as_view()),
    path('admin/tables/', v.AdminTableListCreateView.as_view()),
    path('admin/tables/<int:pk>/', v.AdminTableDetailView.as_view()),
    path('admin/bookings/', v.AdminBookingListCreateView.as_view()),
    path('admin/bookings/<int:pk>/', v.AdminBookingDetailView.as_view()),
    path('admin/revenue/', v.AdminRevenueView.as_view()),
    path('admin/settings/', v.AdminSettingsView.as_view()),
    path('admin/waiters/', v.AdminWaiterListCreateView.as_view()),
    path('admin/waiters/<int:pk>/', v.AdminWaiterDetailView.as_view()),
    # Waiter papagei
    path('auth/google/waiter/', v.WaiterGoogleLoginView.as_view()),
    path('waiter/bookings/', v.WaiterBookingsView.as_view()),
    path('waiter/bookings/<int:pk>/items/', v.WaiterOrderItemView.as_view()),
]
