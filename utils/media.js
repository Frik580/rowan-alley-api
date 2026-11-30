const MEDIA_PATH = /^\/media\/(?:heroes|awards)\/[a-z0-9][a-z0-9-]*\.(?:jpg|png|webp)$/;
const VIDEO_URL = /^https:\/\/rutube\.ru\/play\/embed\/[a-f0-9]{32}\/?$/;

module.exports = { MEDIA_PATH, VIDEO_URL };
