import type { CSSProperties } from 'react';
import { pictureUrl, type Kind, type Picture, type PictureSize } from '../api';
import { fitInto } from './fit';
import { Icon } from './Icon';

interface CoverProps {
  picture: Picture | null;
  kind: Kind;
  // Shown instead of a picture that is not there.
  title: string;
  size: PictureSize;
  // The shape, as width by height, where covers of all shapes have to be of one size.
  frame?: number;
  // For a screen reader, where the title does not stand beside it.
  alt?: string;
  // Moves along to the next screen.
  isMoving?: boolean;
}

const blank = 0.72;

// The picture keeps its place in its own shape and colour until it is there, so nothing jumps. A large one shows the
// small one meanwhile, which came along from the list.
export function Cover({ picture, kind, title, size, frame, alt = '', isMoving = false }: CoverProps) {
  const ratio = picture === null ? blank : picture.width / picture.height;
  const moving: CSSProperties = isMoving ? { viewTransitionName: 'cover' } : {};
  if (picture === null) {
    return (
      <span className="cover blank" style={{ '--ratio': frame ?? blank, ...moving } as CSSProperties}>
        <Icon name={kind} />
        <span>{title}</span>
      </span>
    );
  }

  const small = `url(${pictureUrl(picture, 's')})`;
  const image = { src: pictureUrl(picture, size), width: picture.width, height: picture.height, alt, decoding: 'async', draggable: false } as const;
  if (frame === undefined) {
    return (
      <span className="cover" style={{ '--ratio': ratio, backgroundColor: picture.color, ...(size === 'l' && { backgroundImage: small }), ...moving } as CSSProperties}>
        <img {...image} loading={size === 's' ? 'lazy' : 'eager'} />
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
