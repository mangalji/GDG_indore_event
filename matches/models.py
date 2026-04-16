"""Models for matches app — caches live match data."""
from django.db import models


class CachedMatch(models.Model):
    """Cache of live match data from external API."""
    match_id = models.CharField(max_length=100, unique=True)
    name = models.CharField(max_length=255)
    status = models.CharField(max_length=50, default='LIVE')
    match_type = models.CharField(max_length=20, default='T20')
    venue = models.CharField(max_length=255, blank=True, default='')
    teams = models.JSONField(default=list)
    score = models.JSONField(default=dict)
    team_info = models.JSONField(default=list)
    raw_data = models.JSONField(default=dict)
    last_updated = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-last_updated']

    def __str__(self):
        return f"{self.name} ({self.status})"
