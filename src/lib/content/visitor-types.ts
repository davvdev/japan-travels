export type VisitorPlaceReference = {
  id: string;
  name: string;
  slug: string;
  countryCode: string;
  region: string | null;
};

export type VisitorPlaceSummary = VisitorPlaceReference & {
  summary: string | null;
  latitude: number | null;
  longitude: number | null;
  storyCount: number;
};

export type VisitorStorySummary = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  firstPublishedAt: string;
  tripStart: string | null;
  tripEnd: string | null;
  places: VisitorPlaceReference[];
};

export type VisitorPhoto = {
  mediaId: string;
  width: number;
  height: number;
};

export type VisitorVideo = {
  externalId: string;
  startSeconds: number;
};

export type VisitorMedia = {
  id: string;
  kind: 'photo' | 'video';
  position: number;
  caption: string | null;
  altText: string;
  capturedAt: string | null;
  photo: VisitorPhoto | null;
  video: VisitorVideo | null;
};

export type VisitorStorySection = {
  id: string;
  heading: string;
  body: string;
  position: number;
  anchor: string;
  place: VisitorPlaceReference | null;
  media: VisitorMedia[];
};

export type VisitorStory = {
  post: VisitorStorySummary;
  sections: VisitorStorySection[];
};

export type VisitorPlaceEntry = VisitorStorySection & {
  story: VisitorStorySummary;
};

export type VisitorPlaceDetail = {
  place: VisitorPlaceSummary;
  entries: VisitorPlaceEntry[];
};

export type HomeLatestStory = VisitorStorySummary;

export type HomeMapPlace = VisitorPlaceSummary & {
  latitude: number;
  longitude: number;
};

export type HomeMapTrip = {
  id: string;
  title: string;
  slug: string;
  stops: string[];
};

export type HomeJournalData = {
  latestStory: HomeLatestStory | null;
  places: HomeMapPlace[];
  trips: HomeMapTrip[];
};
