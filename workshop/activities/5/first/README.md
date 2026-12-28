# Queue observations · synthetic counts

The two CSVs contain one count per minute, from 09:00 to 09:59 inclusive.
A count includes everyone entering the queue at that minute. Each desk
starts one check-in per minute. Service takes a minute. Arrival order is
preserved. A helper joins for one continuous shift. Wait excludes service.
The permanent desk stays open after ten to clear any remaining queue.
This is a simplified teaching model. It cannot predict a real service.

The additional fictional examples use models.json. For the three alternative
services add the indicated extra people at the chosen peak minute to a flow
of one per minute. Business inputs are price, variable cost, fixed cost and
places sold. Project inputs are design, setup, rehearsal and deadline in days.
