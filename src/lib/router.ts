import { useEffect, useState } from 'react';

export type Route =
  | { name: 'today' }
  | { name: 'beach'; id: string }
  | { name: 'map' }
  | { name: 'alerts' }
  | { name: 'about' };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/^\/+/, '');
  const [first, second] = path.split('/');
  if (first === 'beach' && second) return { name: 'beach', id: second };
  if (first === 'map') return { name: 'map' };
  if (first === 'alerts') return { name: 'alerts' };
  if (first === 'about') return { name: 'about' };
  return { name: 'today' };
}

export function href(route: Route): string {
  switch (route.name) {
    case 'today':
      return '#/';
    case 'beach':
      return `#/beach/${route.id}`;
    default:
      return `#/${route.name}`;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      document.querySelector('.screen')?.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
