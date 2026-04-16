"""
ASGI config for Cricket Fan-Grid.
Routes HTTP to Django and WebSocket to Channels consumers.
"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'cricket_fan_grid.settings')
django.setup()

from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import AllowedHostsOriginValidator
from django.core.asgi import get_asgi_application
from fanzone.middleware import JWTAuthMiddleware
from fanzone.routing import websocket_urlpatterns

application = ProtocolTypeRouter({
    'http': get_asgi_application(),
    'websocket': AllowedHostsOriginValidator(
        JWTAuthMiddleware(
            URLRouter(websocket_urlpatterns)
        )
    ),
})
