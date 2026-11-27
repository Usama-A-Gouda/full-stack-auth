import { ServiceUnavailableException } from '@nestjs/common';
import { Connection, STATES } from 'mongoose';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';

export function requireDatabase(connection: Connection): void {
  if (connection.readyState !== STATES.connected)
    throw new ServiceUnavailableException(
      errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
    );
}
