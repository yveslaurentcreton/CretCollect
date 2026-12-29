import type { CSSProperties, SyntheticEvent } from 'react';
import { pictureUrl, type Picture, type PictureSize } from '../api';
import { blankRatio, fitInto } from './fit';

interface CoverProps {
  picture: Picture | null;
  // Shown instead of a picture that is not there. It stands beside the cover as well, so a screen reader leaves it out.
  title: string;
  size: PictureSize;
  // The shape, as width by height, where covers of all shapes have to be of one size.
  frame?: number;
  // For a screen reader, where the title does not stand beside it.
  alt?: string;
  // Moves along to the next screen.
  isMoving?: boolean;
}

// Without a connection a large picture may not be on the device, and then the small one below it does.
const hide = ({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
  currentTarget.hidden = true;
};

// The picture keeps its place in its own shape and colour until it is there, so nothing jumps. A large one shows the
// small one meanwhile, which came along from the list.
export function Cover({ picture, title, size, frame, alt = '', isMoving = false }: CoverProps) {
  const ratio = picture === null ? blankRatio : picture.width / picture.height;
  const moving: CSSProperties = isMoving ? { viewTransitionName: 'cover' } : {};
  if (picture === null) {
    return (
      <span className="cover blank" style={{ '--ratio': frame ?? blankRatio, ...moving } as CSSProperties}>
        <span aria-hidden="true">{title}</span>
      </span>
    );
  }

  const small = `url(${pictureUrl(picture, 's')})`;
  const image = { src: pictureUrl(picture, size), width: picture.width, height: picture.height, alt, decoding: 'async', draggable: false } as const;
  if (frame === undefined) {
    return (
      <span className="cover" style={{ '--ratio': ratio, backgroundColor: picture.color, ...(size === 'l' && { backgroundImage: small }), ...moving } as CSSProperties}>
        <img key={picture.id} {...image} loading={size === 's' ? 'lazy' : 'eager'} onError={hide} />
      </span>
    );
  }

  const { width, height, isWhole } = fitInto(frame, ratio);
  const place = { width: `${width * 100}%`, height: `${height * 100}%` };
  return (
    <span className="cover framed" style={{ '--ratio': frame, backgroundColor: picture.color, ...(!isWhole && moving) } as CSSProperties}>
      {isWhole && <span className="around" style={{ backgroundImage: small }} />}
      <img {...image} className={isWhole ? 'whole' : undefined} style={{ ...place, ...(isWhole && moving) }} loading="lazy" />
    </span>
  );
}
