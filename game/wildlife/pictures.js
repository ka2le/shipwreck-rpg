import {ImageLoader, Source, Texture} from 'three';

// Families of one kind wear the same pictures. Each picture is fetched and unpacked once, and lies on the graphics
// card once, for as long as anybody nearby wears it. Every family has textures of its own and gives them back
// with dispose().
const files = new Map();

function lend(texture, source, returned) {
  texture.dispose(); // what may have stood in for it
  texture.source = source;
  texture.version++; // look again, but do not send the picture itself once more
  texture.userData.lent = true; // see release
  const back = () => {
    texture.removeEventListener('dispose', back);
    returned?.();
  };
  texture.addEventListener('dispose', back);
  return texture;
}

// fit may turn the picture into a smaller one, always the same way for one address.
export async function picture({href}, {onto = new Texture(), fit = image => image} = {}) {
  if (!files.has(href)) {
    const loading = new ImageLoader().loadAsync(href).then(fit).then(image => new Source(image));
    files.set(href, {loading, worn: 0});
  }
  const file = files.get(href);
  file.worn++;
  const returned = () => {
    if (--file.worn) return;
    if (files.get(href) === file) files.delete(href);
    file.loading.then(({data}) => data.close?.(), () => {});
  };
  try {
    const source = await file.loading;
    source.version ||= 1;
    return lend(onto, source, returned);
  } catch (error) {
    returned();
    throw error;
  }
}

// The same for textures that somebody else keeps, such as those of a tree that an animal lives in.
export function borrow(texture) {
  const {source} = texture, {version} = source, own = texture.clone();
  source.version = version;
  return lend(own, source);
}
