import { SessionClaims } from '../dto/session-claims';

export abstract class TokenVerifierPort {
  abstract verify(token: string, nowSeconds?: number): SessionClaims;
}
