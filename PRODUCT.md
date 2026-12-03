# Product

register: product

## What it is

Dicomm Traffic is Dicomm McCann's internal portal for recording vehicle journeys and managing the company fleet. It
replaces and improves an older PHP "Driver Logbook" (it keeps the same jobs, not the same screens).

## Users

- **Administrators** (a few people, at a desk, mostly on a laptop in an office during the day). They keep the fleet
  accurate: deactivate cars and drivers who have left, reactivate them, check mileage, and pull reports. They need to
  see what needs attention at a glance and act in one or two clicks.
- **Drivers** (many people, often on a phone, between jobs or standing next to the car). They pick a vehicle, record a
  journey in under a minute, and check their own trips and total mileage. They are not technical and will not read
  instructions.

## Product purpose

Accurate mileage and trip records, with a fleet list that always reflects who and what is really in service.
Deactivation is the headline admin capability: inactive cars and drivers disappear from daily use but their history
and reports are preserved.

## Brand and tone

Dicomm McCann: confident red (#E82828) on near-black and white. Professional and plain, not playful. Copy is short,
active and specific ("Deactivate", "Record journey"), sentence case.

## Anti-references

- Generic SaaS dashboard template: big gradient hero numbers, identical icon cards, decorative glass.
- Anything that looks like the old PHP portal: stacked full-width buttons on a photo background.
- Red used everywhere. Red is for the primary action and the current location; it must not become wallpaper or
  signal "error" on every screen.

## Strategic principles

1. The first screen answers "what needs my attention?" before anything else.
2. Same vocabulary and component shapes on every screen; consistency is the affordance.
3. Every action shows its pending state; nothing is a blank wait.
4. Drivers get the shortest path to "record a journey"; admins get density and control.
5. Inactive is a first-class state, visible and reversible, never a hidden delete.

## Open items

- Reference dashboard screenshot from the client is pending; adjust layout to it when it arrives.
- Default theme is light (office daytime use); dark is a toggle.
