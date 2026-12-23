const dialog = document.querySelector('dialog');
const enlarged = dialog.querySelector('img');
for (const image of document.querySelectorAll('figure img')) {
  const button = image.parentElement;
  const label = button.getAttribute('aria-label');
  function failed() {
    button.setAttribute('aria-label', 'Retry loading ' + image.alt);
    const message = document.createElement('span');
    message.textContent = 'Retry image';
    button.append(message);
  }
  image.addEventListener('error', failed);
  if (image.complete && !image.naturalWidth) failed();
  button.addEventListener('click', () => {
    if (button.querySelector('span')) {
      button.querySelector('span').remove();
      button.setAttribute('aria-label', label);
      image.src = image.src;
      return;
    }
    enlarged.src = image.src;
    enlarged.alt = image.alt;
    dialog.showModal();
  });
}
dialog.addEventListener('click', () => dialog.close());
