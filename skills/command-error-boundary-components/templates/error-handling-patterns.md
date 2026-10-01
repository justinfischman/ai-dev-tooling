<!-- Portable skill; edit this capsule directly. -->

# Examples

**Good — with error boundary:**
```typescript
import { ErrorBoundary } from '@/components/ErrorBoundary';

export function DataPage() {
  return (
    <ErrorBoundary fallback={<ErrorFallback />}>
      <DataComponent />
    </ErrorBoundary>
  );
}
```

**Good — with inline error handling:**
```typescript
export function DataComponent() {
  const [error, setError] = useState<Error | null>(null);

  if (error) {
    return <div>Error: {error.message}</div>;
  }

  return <div>{/* content */}</div>;
}
```

**Error Boundary Implementation:**
```typescript
import React from 'react';

interface Props {
  children: React.ReactNode;
  fallback: React.ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log to error tracking service
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
```

**Bad:**
```typescript
// No error handling — will white-screen on failure
export function DataComponent() {
  const { data } = useQuery('/api/data');  // May fail!
  return <div>{data.map(item => <Item {...item} />)}</div>;
}
```
