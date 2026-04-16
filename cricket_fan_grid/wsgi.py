"""
WSGI config for Cricket Fan-Grid.
"""
import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'cricket_fan_grid.settings')
application = get_wsgi_application()
