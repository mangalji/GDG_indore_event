"""API views for matches app — live cricket data."""
import requests
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.conf import settings


DEMO_MATCHES = [
    {
        'id': 'match_ind_aus_2026',
        'name': 'India vs Australia',
        'status': 'Live',
        'matchType': 'T20I',
        'venue': 'Wankhede Stadium, Mumbai',
        'teams': ['India', 'Australia'],
        'score': [
            {'team': 'India', 'inning': 'India Innings', 'r': 185, 'w': 4, 'o': 18.2},
            {'team': 'Australia', 'inning': 'Australia Innings', 'r': 142, 'w': 6, 'o': 15.0}
        ],
        'teamInfo': [
            {'name': 'India', 'shortname': 'IND', 'img': ''},
            {'name': 'Australia', 'shortname': 'AUS', 'img': ''}
        ]
    },
    {
        'id': 'match_eng_sa_2026',
        'name': 'England vs South Africa',
        'status': 'Live',
        'matchType': 'ODI',
        'venue': "Lord's, London",
        'teams': ['England', 'South Africa'],
        'score': [
            {'team': 'England', 'inning': 'England Innings', 'r': 267, 'w': 5, 'o': 42.3},
            {'team': 'South Africa', 'inning': 'SA Innings', 'r': 201, 'w': 8, 'o': 38.0}
        ],
        'teamInfo': [
            {'name': 'England', 'shortname': 'ENG', 'img': ''},
            {'name': 'South Africa', 'shortname': 'SA', 'img': ''}
        ]
    },
    {
        'id': 'match_pak_nz_2026',
        'name': 'Pakistan vs New Zealand',
        'status': 'Live',
        'matchType': 'Test',
        'venue': 'Rawalpindi Cricket Stadium',
        'teams': ['Pakistan', 'New Zealand'],
        'score': [
            {'team': 'Pakistan', 'inning': 'Pakistan 1st Innings', 'r': 345, 'w': 7, 'o': 89.2},
            {'team': 'New Zealand', 'inning': 'NZ 1st Innings', 'r': 189, 'w': 10, 'o': 62.4}
        ],
        'teamInfo': [
            {'name': 'Pakistan', 'shortname': 'PAK', 'img': ''},
            {'name': 'New Zealand', 'shortname': 'NZ', 'img': ''}
        ]
    },
    {
        'id': 'match_wi_sl_2026',
        'name': 'West Indies vs Sri Lanka',
        'status': 'Live',
        'matchType': 'T20I',
        'venue': 'Kensington Oval, Barbados',
        'teams': ['West Indies', 'Sri Lanka'],
        'score': [
            {'team': 'West Indies', 'inning': 'WI Innings', 'r': 156, 'w': 3, 'o': 14.5},
            {'team': 'Sri Lanka', 'inning': 'SL Innings', 'r': 98, 'w': 2, 'o': 10.0}
        ],
        'teamInfo': [
            {'name': 'West Indies', 'shortname': 'WI', 'img': ''},
            {'name': 'Sri Lanka', 'shortname': 'SL', 'img': ''}
        ]
    },
    {
        'id': 'match_ban_zim_2026',
        'name': 'Bangladesh vs Zimbabwe',
        'status': 'Live',
        'matchType': 'ODI',
        'venue': 'Sher-e-Bangla Stadium, Dhaka',
        'teams': ['Bangladesh', 'Zimbabwe'],
        'score': [
            {'team': 'Bangladesh', 'inning': 'BAN Innings', 'r': 198, 'w': 6, 'o': 35.1},
            {'team': 'Zimbabwe', 'inning': 'ZIM Innings', 'r': 167, 'w': 9, 'o': 33.0}
        ],
        'teamInfo': [
            {'name': 'Bangladesh', 'shortname': 'BAN', 'img': ''},
            {'name': 'Zimbabwe', 'shortname': 'ZIM', 'img': ''}
        ]
    },
    {
        'id': 'match_ipl_csk_mi',
        'name': 'CSK vs Mumbai Indians',
        'status': 'Live',
        'matchType': 'IPL',
        'venue': 'MA Chidambaram Stadium, Chennai',
        'teams': ['Chennai Super Kings', 'Mumbai Indians'],
        'score': [
            {'team': 'CSK', 'inning': 'CSK Innings', 'r': 210, 'w': 3, 'o': 19.4},
            {'team': 'MI', 'inning': 'MI Innings', 'r': 175, 'w': 5, 'o': 16.2}
        ],
        'teamInfo': [
            {'name': 'Chennai Super Kings', 'shortname': 'CSK', 'img': ''},
            {'name': 'Mumbai Indians', 'shortname': 'MI', 'img': ''}
        ]
    },
]


class LiveMatchesView(APIView):
    """Fetch live cricket matches from API or return demo data."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        api_key = settings.CRICKET_API_KEY
        if api_key:
            try:
                response = requests.get(
                    f'https://api.cricapi.com/v1/currentMatches?apikey={api_key}&offset=0',
                    timeout=10
                )
                data = response.json()
                # Check for success AND that data is a non-empty list
                if data.get('status') == 'success' and data.get('data'):
                    # Filter out any items that aren't actually matches if needed
                    matches = data['data']
                    if len(matches) > 0:
                        return Response({'matches': matches, 'source': 'live'})
            except Exception as e:
                print(f"API Error: {e}")
                pass
        
        # Always return demo matches if live data is missing or empty
        print("Falling back to Demo Matches")
        return Response({'matches': DEMO_MATCHES, 'source': 'demo'})


class MatchDetailView(APIView):
    """Get details for a specific match."""
    permission_classes = [IsAuthenticated]

    def get(self, request, match_id):
        api_key = settings.CRICKET_API_KEY
        if api_key:
            try:
                response = requests.get(
                    f'https://api.cricapi.com/v1/match_info?apikey={api_key}&id={match_id}',
                    timeout=10
                )
                data = response.json()
                if data.get('status') == 'success' and data.get('data'):
                    return Response({'match': data['data'], 'source': 'live'})
            except Exception:
                pass
        # Fallback to demo
        match = next((m for m in DEMO_MATCHES if m['id'] == match_id), None)
        if match:
            return Response({'match': match, 'source': 'demo'})
        return Response({'error': 'Match not found'}, status=404)
