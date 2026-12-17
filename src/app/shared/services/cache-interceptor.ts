import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { of, tap } from 'rxjs';
import { RequestCache } from './request-cache';

/** Serves GET responses from a short-lived in-memory cache. */
export const cachingInterceptor: HttpInterceptorFn = (req, next) => {
  const cache = inject(RequestCache);
  const cachedResponse = cache.get(req);
  if (cachedResponse) {
    return of(cachedResponse);
  }
  return next(req).pipe(
    tap(event => {
      if (event instanceof HttpResponse) {
        cache.put(req, event);
      }
    })
  );
};
