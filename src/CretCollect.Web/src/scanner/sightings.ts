// Turns what the camera reads, many times a second, into codes that someone meant to scan.

const forgottenAfter = 1_500;
const together = 700;

export class Sightings {
  private candidate: { code: string; at: number } | undefined;
  private held: { code: string; at: number } | undefined;

  // The code when it is new, or null. Two pictures have to agree, because one may be misread. A code that stays in view
  // counts once, until it was away for a while.
  see(code: string | undefined, now: number): string | null {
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

    if (code !== this.candidate?.code || now - this.candidate.at > together) {
      this.candidate = { code, at: now };
      return null;
    }

    this.candidate = undefined;
    this.held = { code, at: now };
    return code;
  }
}
