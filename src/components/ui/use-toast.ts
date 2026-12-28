'use client';

import * as React from 'react';
import type { ToastProps } from './toast';

const TOAST_LIMIT = 4;
const TOAST_REMOVE_DELAY = 5000;

export interface ToasterToast extends Omit<ToastProps, 'title'> {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}

type Action =
  | { type: 'ADD_TOAST'; toast: ToasterToast }
  | { type: 'DISMISS_TOAST'; toastId?: string }
  | { type: 'REMOVE_TOAST'; toastId?: string };

interface State {
  toasts: ToasterToast[];
}

let count = 0;
function genId(): string {
  count = (count + 1) % Number.MAX_SAFE_INTEGER;
  return count.toString();
}

const toastTimeouts = new Map<string, ReturnType<typeof setTimeout>>();
const listeners: Array<(state: State) => void> = [];
let memoryState: State = { toasts: [] };

function dispatch(action: Action) {
  switch (action.type) {
    case 'ADD_TOAST':
      memoryState = {
        toasts: [action.toast, ...memoryState.toasts].slice(0, TOAST_LIMIT),
      };
      break;
    case 'DISMISS_TOAST': {
      const { toastId } = action;
      const targets = toastId
        ? memoryState.toasts.filter((t) => t.id === toastId)
        : memoryState.toasts;
      for (const target of targets) {
        if (!toastTimeouts.has(target.id)) {
          const timeout = setTimeout(() => {
            toastTimeouts.delete(target.id);
            dispatch({ type: 'REMOVE_TOAST', toastId: target.id });
          }, TOAST_REMOVE_DELAY);
          toastTimeouts.set(target.id, timeout);
        }
      }
      memoryState = {
        toasts: memoryState.toasts.map((t) =>
          t.id === toastId || toastId === undefined ? { ...t, open: false } : t,
        ),
      };
      break;
    }
    case 'REMOVE_TOAST':
      memoryState = {
        toasts:
          action.toastId === undefined
            ? []
            : memoryState.toasts.filter((t) => t.id !== action.toastId),
      };
      break;
  }

  for (const listener of listeners) {
    listener(memoryState);
  }
}

export function toast(props: Omit<ToasterToast, 'id'>) {
  const id = genId();
  const dismiss = () => dispatch({ type: 'DISMISS_TOAST', toastId: id });

  dispatch({
    type: 'ADD_TOAST',
    toast: {
      ...props,
      id,
      open: true,
      duration: props.duration ?? 4500,
      onOpenChange: (open) => {
        if (!open) dismiss();
      },
    },
  });

  return { id, dismiss };
}

export function useToast() {
  const [state, setState] = React.useState<State>(memoryState);

  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) listeners.splice(index, 1);
    };
  }, []);

  return {
    ...state,
    toast,
    dismiss: (toastId?: string) => dispatch({ type: 'DISMISS_TOAST', toastId }),
  };
}
