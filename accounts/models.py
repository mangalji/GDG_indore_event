"""Custom User model for Cricket Fan-Grid."""
import random
from django.contrib.auth.models import AbstractUser
from django.db import models


AVATAR_COLORS = [
    '#00f0ff', '#ff00aa', '#00ff88', '#ffaa00', '#aa44ff',
    '#ff4444', '#44ff88', '#ff8844', '#4488ff', '#ff44ff',
]


class User(AbstractUser):
    """Extended user with avatar color and fan profile."""
    email = models.EmailField(unique=True)
    avatar_color = models.CharField(max_length=7, default='#00f0ff')
    fan_score = models.IntegerField(default=0)
    favorite_team = models.CharField(max_length=100, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def save(self, *args, **kwargs):
        if not self.pk and self.avatar_color == '#00f0ff':
            self.avatar_color = random.choice(AVATAR_COLORS)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.username} ({self.email})"
