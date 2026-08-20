import { describe, expect, it } from 'bun:test';
import { createErrorResponse, createSuccessResponse } from './response_util';

describe('createSuccessResponse', () => {
  it('should create success response with default values', () => {
    expect(createSuccessResponse({ result: { id: '1' } })).toEqual({
      code: 200,
      message: 'Operation successful',
      result: { id: '1' },
    });
  });

  it('should create success response with custom code and message', () => {
    expect(createSuccessResponse({ result: [], code: 201, message: 'Created' })).toEqual({
      code: 201,
      message: 'Created',
      result: [],
    });
  });
});

describe('createErrorResponse', () => {
  it('should create error response with default values', () => {
    expect(createErrorResponse()).toEqual({
      code: 500,
      message: 'Internal server error',
      errors: [],
    });
  });

  it('should create error response with custom values', () => {
    expect(createErrorResponse({ code: 404, message: 'Not found', errors: ['missing'] })).toEqual({
      code: 404,
      message: 'Not found',
      errors: ['missing'],
    });
  });
});
