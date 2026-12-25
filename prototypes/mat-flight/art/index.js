// Every picture the interface shows. Vite adds a hash to each file, and the
// offline build keeps whatever is listed here.
const file=(path)=>path.href;
export const coursePictures={
  forest:file(new URL('./forest.webp',import.meta.url)),
  weave:file(new URL('./weave.webp',import.meta.url)),
  rush:file(new URL('./rush.webp',import.meta.url)),
  reef:file(new URL('./reef.webp',import.meta.url)),
  candy:file(new URL('./candy.webp',import.meta.url)),
};
// The three difficulties, named after the settings they choose.
export const pacePictures={
  gentle:file(new URL('./gentle.webp',import.meta.url)),
  breezy:file(new URL('./breezy.webp',import.meta.url)),
  speedy:file(new URL('./speedy.webp',import.meta.url)),
};
export const star=file(new URL('./star.webp',import.meta.url));
export const starAgain=file(new URL('./star-again.webp',import.meta.url));
export const hand=file(new URL('./hand.webp',import.meta.url));
// Ellie and Lumi on their mat, for the loading screen.
export const riders=file(new URL('./riders.webp',import.meta.url));
