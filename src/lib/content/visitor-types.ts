export type HomeLatestStory = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  firstPublishedAt: string;
  tripStart: string | null;
  tripEnd: string | null;
};

export type HomeMapPlace = {
  id: string;
  name: string;
  slug: string;
  region: string | null;
  latitude: number;
  longitude: number;
};

export type HomeJournalData = {
  latestStory: HomeLatestStory | null;
  places: HomeMapPlace[];
};
