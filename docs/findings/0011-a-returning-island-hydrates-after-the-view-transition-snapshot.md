# A returning island hydrates after the View Transition snapshot

Found 2026-12-04.

On a ClientRouter navigation back to the home page, the incoming `client:load`
table island hydrates only after `viewTransition.ready` — after the new state's
snapshot is taken. Measured on the production build (system Chrome): with the
sort held in a module atom and restored on hydration, at `ready` the table was
still in the server's initial order and the morph's named row sat at index 28;
the rows reordered to the stored sort only later, so the morph landed on the
wrong slot and the row then jumped.

The cause is in Astro's router: the `astro:before-swap` event's `swap()` runs
synchronously and the View Transition's update callback resolves right after
`astro:after-swap`, while island hydration awaits a dynamic import. Nothing in
the swap can wait for it.

What it means: anything the return snapshot must show has to already be in the
incoming document's HTML. The last point that can still change it
asynchronously, before the transition starts, is the `astro:before-preparation`
loader (it runs before `startViewTransition`). Since Preact's `hydrate()` does
not patch attributes (docs/findings/0003), a rearranged document must also be
exactly what the island renders first.
