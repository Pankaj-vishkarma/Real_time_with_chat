// Play audio from server
export function playAudio(url) {
  const audio = new Audio(url);
  audio.play();
}
