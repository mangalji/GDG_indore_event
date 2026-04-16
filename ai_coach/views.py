"""AI Coach views — Gemini-powered cricket insights."""
import json
import re
import requests
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.conf import settings


DEMO_INSIGHTS = [
    "Bowling change needed — current bowler's economy has spiked to 12.5 in the last 3 overs. Consider bringing in the off-spinner.",
    "Field placement gap detected on the off-side — 68% of boundaries coming through covers. Third man and point need adjustment.",
    "Batting team approaching powerplay surge — run rate dropping below required. Expect aggressive shots in next 2 overs.",
    "Spin turning sharply from the rough patch — left-arm orthodox could be devastating from the pavilion end.",
    "Partnership building well at 4.8 RPO — rotating strike effectively with a boundary every 12 balls on average.",
    "Top-order collapse risk — both openers playing at 110+ SR but edging frequently. Swing bowler could break through.",
    "Death bowling strategy: mix yorkers with slow bouncers. Batsman has a 70% mishit rate against back-of-length slower balls.",
    "DRS opportunity missed — ball tracking showed the LBW appeal was clipping leg stump. Review would have been successful.",
    "Current run chase probability: 42% based on required rate 9.8 RPO with 7 wickets remaining.",
    "Pressure index rising — dot ball percentage increased to 55% in the last 5 overs. Fielding team gaining momentum.",
]


class AIInsightView(APIView):
    """Generate AI-powered cricket tactical insights."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        match_context = request.data.get('match_context', '')
        api_key = settings.GEMINI_API_KEY

        if api_key and match_context:
            try:
                return self._get_gemini_insights(api_key, match_context)
            except Exception as e:
                pass

        # Fallback: return demo insights
        import random
        selected = random.sample(DEMO_INSIGHTS, min(3, len(DEMO_INSIGHTS)))
        return Response({'insights': selected, 'source': 'demo'})

    def _get_gemini_insights(self, api_key, match_context):
        """Call Gemini API for real insights."""
        url = f'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}'
        prompt = (
            "You are an expert cricket analyst and AI coach providing real-time tactical insights "
            "during a live match. Given this match context, provide exactly 3 brief but insightful "
            "tactical observations. Each should be 1-2 sentences. Be specific about field placements, "
            "bowling strategies, batting approaches, or momentum shifts. "
            "Return ONLY a JSON array of 3 strings.\n\n"
            f"Match Context: {match_context}"
        )

        response = requests.post(url, json={
            'contents': [{'parts': [{'text': prompt}]}]
        }, timeout=15)

        data = response.json()
        text = data.get('candidates', [{}])[0].get('content', {}).get('parts', [{}])[0].get('text', '')

        # Parse JSON from response
        json_match = re.search(r'\[[\s\S]*?\]', text)
        if json_match:
            insights = json.loads(json_match.group())
            return Response({'insights': insights, 'source': 'gemini'})

        return Response({'insights': [text], 'source': 'gemini'})


class AICommentaryView(APIView):
    """Generate AI commentary for a specific match event."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        event = request.data.get('event', '')
        match_context = request.data.get('match_context', '')
        api_key = settings.GEMINI_API_KEY

        if api_key and event:
            try:
                url = f'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}'
                prompt = (
                    "You are an exciting cricket commentator. Generate a short, enthusiastic "
                    "commentary line (max 2 sentences) for this cricket event. Be dramatic and fun.\n\n"
                    f"Event: {event}\nMatch Context: {match_context}"
                )
                response = requests.post(url, json={
                    'contents': [{'parts': [{'text': prompt}]}]
                }, timeout=10)
                data = response.json()
                text = data.get('candidates', [{}])[0].get('content', {}).get('parts', [{}])[0].get('text', '')
                return Response({'commentary': text.strip(), 'source': 'gemini'})
            except Exception:
                pass

        # Fallback
        fallback_comments = {
            'six': "MASSIVE! That ball has disappeared into the stands! The crowd goes absolutely wild! 🏏💥",
            'four': "Cracking shot! Finds the gap beautifully and races away to the boundary! 🏏",
            'wicket': "GONE! The stumps are shattered! What a delivery — the batsman had no answer to that! ⚡",
            'catch': "CAUGHT! What a stunning grab in the deep! The fielder made it look effortless! 🤲",
            'runout': "RUN OUT! Brilliant direct hit from the fielder — the batsman was a yard short! 🎯",
        }
        commentary = fallback_comments.get(event, "What a moment in this match! The tension is palpable! 🏏")
        return Response({'commentary': commentary, 'source': 'demo'})
