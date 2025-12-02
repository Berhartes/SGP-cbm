/**
 * Custom error classes for repository layer
 */

export class RepositoryError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'RepositoryError';
  }
}

export class NotFoundError extends RepositoryError {
  constructor(entity: string, identifier: string | number) {
    super(`${entity} not found: ${identifier}`);
    this.name = 'NotFoundError';
  }
}

export class DuplicateError extends RepositoryError {
  constructor(entity: string, field: string, value: string | number) {
    super(`${entity} with ${field} '${value}' already exists`);
    this.name = 'DuplicateError';
  }
}

export class DatabaseError extends RepositoryError {
  constructor(message: string, cause?: unknown) {
    super(`Database error: ${message}`, cause);
    this.name = 'DatabaseError';
  }
}

export class ValidationError extends RepositoryError {
  constructor(message: string) {
    super(`Validation error: ${message}`);
    this.name = 'ValidationError';
  }
}
