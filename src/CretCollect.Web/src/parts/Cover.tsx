import type { CSSProperties } from 'react';
import { pictureUrl, type Kind, type Picture, type PictureSize } from '../api';
import { Icon } from './Icon';

interface CoverProps {
  picture: Picture | null;
  kind: Kind;
  // Shown instead of a picture that is not there.
  title: string;
  size: PictureSize;
  // For a screen reader, where the title does not stand beside it.
  alt?: string;
  // Moves along to the next screen.
  isMoving?: boolean;
}

// The picture keeps its place in its own shape and colour until it is there, so nothing jumps. A large one shows the
// small one meanwhile, which came along from the list.
export function Cover({ picture, kind, title, size, alt = '', isMoving = false }: CoverProps) {
  const style = { '--ratio': picture === null ? 0.72 : picture.width / picture.height, ...(isMoving && { viewTransitionName: 'cover' }) } as CSSProperties;
  if (picture === null) {
    return (
      <span className="cover blank" style={style}>
        <Icon name={kind} />
        <span>{title}</span>
      </span>
    );
  }

  return (
    <span className="cover" style={{ ...style, backgroundColor: picture.color, ...(size === 'l' && { backgroundImage: `url(${pictureUrl(picture, 's')})` }) }}>
      <img
        src={pictureUrl(picture, size)}
        width={picture.width}
        height={picture.height}
        alt={alt}
        loading={size === 's' ? 'lazy' : 'eager'}
        decoding="async"
        draggable={false}
      />
    </span>
  );
}
