export const COURSE_DETAIL_BASE_PATH = "/curso";

export const buildCoursePath = (slugOrId: string) => {
  return `${COURSE_DETAIL_BASE_PATH}/${encodeURIComponent(slugOrId)}`;
};

export const isUuidLike = (value: string) => {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
};
