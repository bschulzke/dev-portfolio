# Projects page: technology filter

How the filter is found on the page (so the tests and the app agree):
- The tags sit in a group labelled "Filter by technology". Each tag is a real button whose visible text is the technology name exactly as written in the project's stack, and it carries `aria-pressed`.
- Once at least one tag is selected, a group labelled "Active filters" lists one button per selected tag, named "Remove <tech>", and a button named "Reset filters" appears.
- A status message (`role="status"`) says how many projects are showing.

## TECH-1: One tag for every technology in the published projects
The Projects page shows one tag for every distinct technology in the stacks of published projects. A technology used by several projects appears once. A technology used only by an unpublished project does not appear. On first load no tag is selected, and every published project is listed.
Example: published projects use stacks [Vue 3, TypeScript, Docker], [TypeScript, Node 22], [Vue 3, Node 22, TypeScript] and [Vue]; an unpublished one uses [Rust, Docker]. The tags are Vue 3, TypeScript, Docker, Node 22 and Vue (five, TypeScript once), with no Rust tag, and all four published projects are listed. With the real site data the tags are exactly the distinct stack entries of the published projects.

## TECH-2: Clicking a tag shows only projects that use it
Clicking a tag lists only the published projects whose stack contains that technology, and the tag shows as pressed (`aria-pressed="true"`). Matching is on the whole technology name: "Vue" does not match a project that only uses "Vue 3", and "Vue 3" does not match a project that only uses "Vue".
Example: clicking TypeScript shows the three projects that list TypeScript and hides the one that doesn't. Clicking Vue shows only the project whose stack has "Vue".

## TECH-3: Several tags narrow to projects that have all of them
Selecting more than one tag lists only projects whose stacks contain every selected technology, not any of them.
Example: Vue 3 alone shows two projects; adding TypeScript still shows those two; adding Docker shows only the first project; Node 22 and Docker together show none.

## TECH-4: A single tag can be removed
A selected tag can be removed on its own in two ways: clicking its "Remove <tech>" button in the "Active filters" group, or clicking the pressed tag again. The other selected tags stay selected, and the list widens to match.
Example: with Vue 3 and Docker selected (one project), removing Docker leaves Vue 3 selected and shows two projects. With nothing selected there are no "Remove" buttons.

## TECH-5: The whole filter can be reset in one click
When any tag is selected, a "Reset filters" button is shown. Clicking it unselects every tag, shows every published project, and the button goes away. It is not shown while nothing is selected.

## TECH-6: The result is announced, including when nothing matches
A `role="status"` message reads "Showing N of M projects" (M is the number of published projects). When the selected tags match no project, the message says that no projects match, no project cards are shown, and "Reset filters" is still available.
Example: initially "Showing 4 of 4 projects"; after Vue 3 "Showing 2 of 4 projects".

## TECH-7: The filter works from the keyboard
Every tag, "Remove" and "Reset filters" control is a native `button` (so it can be focused and activated with Enter or Space) with a visible text name, and the tag and active-filter lists are in labelled groups.
