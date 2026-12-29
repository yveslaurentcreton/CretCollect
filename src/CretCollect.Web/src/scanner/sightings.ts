// Turns what the camera reads, many times a second, into codes that someone meant to scan.

const forgottenAfter = 1_500;
const together = 700;

export class Sightings {
  private candidate: { code: string; at: number; picture: number } | undefined;
  private held: { code: string; at: number } | undefined;
  private pictures = 0;

  // The code when it is new, or null. Two pictures have to agree, because one may be misread: two shortly after each other,
  // or two in a row, however long a slow phone takes for one. A code that stays in view counts once, until it was away for
  // a while.
  see(code: string | undefined, now: number): string | null {
    this.pictures += 1;
    if (this.held !== undefined && now - this.held.at > forgottenAfter) {
      this.held = undefined;
    }

    if (code === undefined) {
      return null;
    }

    if (code === this.held?.code) {
      this.held.at = now;
      return null;
    }

    const { candidate } = this;
    const isAgreed = candidate?.code === code && (now - candidate.at <= together || this.pictures - candidate.picture === 1);
    if (!isAgreed) {
      this.candidate = { code, at: now, picture: this.pictures };
      return null;
    }

    this.candidate = undefined;
    this.held = { code, at: now };
    return code;
  }
}
