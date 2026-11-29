const studies = () => import('./studies.js?v=20261129-polish');

export const experiments = [
  {
    id: 'stack', title: 'Stacking cards', technology: 'CSS transforms · JavaScript',
    description: 'Three cards slide together to form a single stack. Scroll back to spread them apart again.',
    instructions: 'Scroll inside the preview. On a keyboard, tab to it and use the arrow keys.',
    fallback: 'The preview shows the finished stack.',
    controls: [], reduced: 'Reduced motion is active. The finished stack is shown.',
    load: async () => ({mount: (await studies()).mountStack})
  },
  {
    id: 'line', title: 'Drawing a line', technology: 'SVG · JavaScript',
    description: 'A line draws along a curved route as you scroll. A dot marks the current position.',
    instructions: 'Scroll inside the preview, or tab to it and use the arrow keys.',
    fallback: 'The preview shows the route and its end point.',
    controls: [], reduced: 'Reduced motion is active. The complete route is shown.',
    load: async () => ({mount: (await studies()).mountLine})
  },
  {
    id: 'type', title: 'Responsive lettering', technology: 'CSS transforms · JavaScript',
    description: 'Letters gently move away from a nearby pointer, then settle back into place.',
    instructions: 'Move your pointer or tap a letter. With the preview focused, use the left and right arrow keys.',
    fallback: 'The lettering is shown at rest.',
    controls: [], reduced: 'Reduced motion is active. The letters stay in place.',
    load: async () => ({mount: (await studies()).mountType})
  }
];
