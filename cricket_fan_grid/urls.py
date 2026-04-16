"""
URL configuration for Cricket Fan-Grid: Anti-Gravity Edition.
"""
from django.contrib import admin
from django.urls import path, include
from django.views.generic import TemplateView
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/matches/', include('matches.urls')),
    path('api/fanzone/', include('fanzone.urls')),
    path('api/ai/', include('ai_coach.urls')),
    # Serve the SPA
    path('', TemplateView.as_view(template_name='index.html'), name='home'),
]

# Serve static files in development
if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATICFILES_DIRS[0])

