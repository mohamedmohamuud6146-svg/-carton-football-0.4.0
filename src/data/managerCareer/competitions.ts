import type { CareerClub, CareerCompetition } from '../../types/managerCareer';

export function createSeedCompetitions(clubs: CareerClub[]): CareerCompetition[] {
  const premierClubs = clubs.filter((c) => c.leagueId === 'lg_premier');
  return [
    {
      id: 'lg_premier',
      nameEn: 'Cartoon Champions League Division',
      nameAr: 'دوري النخبة الكرتوني',
      type: 'LEAGUE',
      tier: 1,
      clubIds: premierClubs.map((c) => c.id),
      standings: premierClubs.map((c) => ({
        clubId: c.id,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
        form: [],
      })),
      promotionSpots: 0,
      relegationSpots: 2,
    },
    {
      id: 'cup_national',
      nameEn: 'National Federation Cup',
      nameAr: 'كأس الاتحاد الوطني',
      type: 'DOMESTIC_CUP',
      tier: 1,
      clubIds: premierClubs.map((c) => c.id),
      standings: [],
      promotionSpots: 0,
      relegationSpots: 0,
    },
  ];
}
