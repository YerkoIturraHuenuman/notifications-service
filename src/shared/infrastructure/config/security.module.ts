import { Global, Module } from '@nestjs/common';
import { TokenVerifierPort } from '../../application/ports/token-verifier.port';
import { JwtTokenVerifier } from '../services/jwt-token-verifier';

@Global()
@Module({
  providers: [{ provide: TokenVerifierPort, useClass: JwtTokenVerifier }],
  exports: [TokenVerifierPort],
})
export class SecurityModule {}
