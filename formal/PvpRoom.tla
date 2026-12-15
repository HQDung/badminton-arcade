------------------------------ MODULE PvpRoom ------------------------------
\* Bounded TLA+ model of the PvP room lifecycle in server/roomCore.ts.
\* One room; the real engine stores the same fields in its Room/PlayerSlot records.
\* Timers are nondeterministic Timeout(r) actions that are enabled only while the
\* slot is disconnected, matching the cleared reconnect timer in handleClose/join_room.
EXTENDS Naturals, FiniteSets

CONSTANTS Host, Guest, MaxShot

None == "None"
Roles == {Host, Guest}
Other(r) == IF r = Host THEN Guest ELSE Host
Nop == [r \in Roles |-> FALSE]

VARIABLES state, present, conn, ready, rematch, pending,
          nextStarter, starter, shotId, target, streak

vars == <<state, present, conn, ready, rematch, pending,
          nextStarter, starter, shotId, target, streak>>

Empty == "Empty"
Waiting == "Waiting"
Ready == "Ready"
Playing == "Playing"
Finished == "Finished"

Init ==
  /\ state = Empty
  /\ present = Nop
  /\ conn = Nop
  /\ ready = Nop
  /\ rematch = Nop
  /\ pending = Nop
  /\ nextStarter = Host
  /\ starter = Host
  /\ shotId = 0
  /\ target = None
  /\ streak = 0

\* startMatch state change: clears ready/rematch, sets shot 1 to nextStarter,
\* flips nextStarter. Callers also constrain present/conn/pending.
StartMatchNext ==
  /\ state' = Playing
  /\ starter' = nextStarter
  /\ target' = nextStarter
  /\ nextStarter' = Other(nextStarter)
  /\ shotId' = 1
  /\ streak' = 0
  /\ ready' = Nop
  /\ rematch' = Nop

StartMatch ==
  /\ StartMatchNext
  /\ UNCHANGED <<present, conn, pending>>

\* Shared maybeStartMatch check in server/roomCore.ts: both players present
\* and connected, and both flagged ready (waiting/ready) or rematch (finished).
ReadyToStart(c, rd, rm) ==
  /\ present[Host] /\ present[Guest] /\ c[Host] /\ c[Guest]
  /\ \/ (state \in {Waiting, Ready} /\ rd[Host] /\ rd[Guest])
     \/ (state = Finished /\ rm[Host] /\ rm[Guest])

NewRoom ==
  /\ state = Empty
  /\ present' = [r \in Roles |-> r = Host]
  /\ conn' = [r \in Roles |-> r = Host]
  /\ ready' = Nop
  /\ rematch' = Nop
  /\ pending' = Nop
  /\ nextStarter' = Host
  /\ starter' = Host
  /\ shotId' = 0
  /\ target' = None
  /\ streak' = 0
  /\ state' = Waiting

\* create/join when a slot is open. A finished room with a survivor resets both
\* ready/rematch flags and becomes ready for the newcomer (C19); waiting -> ready
\* only when the other slot is already present.
Join(r) ==
  /\ state # Empty
  /\ ~present[r]
  /\ present' = [present EXCEPT ![r] = TRUE]
  /\ conn' = [conn EXCEPT ![r] = TRUE]
  /\ ready' = IF state = Finished THEN Nop ELSE [ready EXCEPT ![r] = FALSE]
  /\ rematch' = IF state = Finished THEN Nop ELSE [rematch EXCEPT ![r] = FALSE]
  /\ pending' = [pending EXCEPT ![r] = FALSE]
  /\ state' = IF (present[Other(r)] /\ state \in {Waiting, Finished}) THEN Ready ELSE state
  /\ UNCHANGED <<nextStarter, starter, shotId, target, streak>>

\* handleClose: keeps the slot and the room state, starts the grace timer.
Disconnect(r) ==
  /\ present[r] /\ conn[r]
  /\ conn' = [conn EXCEPT ![r] = FALSE]
  /\ pending' = [pending EXCEPT ![r] = TRUE]
  /\ UNCHANGED <<state, present, ready, rematch, nextStarter, starter, shotId, target, streak>>

\* handleMessage join_room with a matching reconnectToken; re-runs the start check.
Reconnect(r) ==
  /\ present[r] /\ ~conn[r]
  /\ LET connNext == [conn EXCEPT ![r] = TRUE]
         pendingNext == [pending EXCEPT ![r] = FALSE]
     IN IF ReadyToStart(connNext, ready, rematch)
        THEN /\ StartMatchNext
             /\ conn' = connNext
             /\ pending' = pendingNext
             /\ present' = present
        ELSE /\ conn' = connNext
             /\ pending' = pendingNext
             /\ UNCHANGED <<state, present, ready, rematch, nextStarter, starter, shotId, target, streak>>

\* removePlayerFromRoom: clears the leaving slot, ends a live match or resets the room.
Remove(r) ==
  /\ present[r]
  /\ LET other == Other(r) IN
       IF present[other]
       THEN /\ present' = [present EXCEPT ![r] = FALSE]
            /\ conn' = [conn EXCEPT ![r] = FALSE]
            /\ pending' = [pending EXCEPT ![r] = FALSE]
            /\ ready' = Nop
            /\ rematch' = Nop
            /\ state' = IF state = Playing THEN Finished ELSE Waiting
            /\ shotId' = 0
            /\ target' = None
            /\ UNCHANGED <<nextStarter, starter, streak>>
       ELSE /\ state' = Empty
            /\ present' = [present EXCEPT ![r] = FALSE]
            /\ conn' = [conn EXCEPT ![r] = FALSE]
            /\ pending' = [pending EXCEPT ![r] = FALSE]
            /\ ready' = Nop
            /\ rematch' = Nop
            /\ shotId' = 0
            /\ target' = None
            /\ UNCHANGED <<nextStarter, starter, streak>>

Leave(r) == present[r] /\ conn[r] /\ Remove(r)
Timeout(r) == present[r] /\ ~conn[r] /\ pending[r] /\ Remove(r)

SetReady(r, val) ==
  /\ present[r] /\ conn[r]
  /\ state \in {Waiting, Ready}
  /\ LET nextReady == [ready EXCEPT ![r] = val]
     IN IF ReadyToStart(conn, nextReady, rematch)
        THEN StartMatch
        ELSE /\ ready' = nextReady
             /\ state' = state
             /\ UNCHANGED <<rematch, present, conn, pending,
                            nextStarter, starter, shotId, target, streak>>

\* A good/perfect swing: +1 streak, next shot id, target switches to the other role.
SwingGood(r) ==
  /\ state = Playing /\ present[r] /\ conn[r] /\ target = r
  /\ shotId > 0 /\ shotId < MaxShot
  /\ shotId' = shotId + 1
  /\ target' = Other(r)
  /\ streak' = streak + 1
  /\ state' = Playing
  /\ UNCHANGED <<present, conn, ready, rematch, pending, nextStarter, starter>>

\* A late/early swing ends the match.
SwingBad(r) ==
  /\ state = Playing /\ present[r] /\ conn[r] /\ target = r /\ shotId > 0
  /\ state' = Finished
  /\ shotId' = 0
  /\ target' = None
  /\ ready' = Nop
  /\ rematch' = Nop
  /\ UNCHANGED <<present, conn, pending, nextStarter, starter, streak>>

\* scheduleShotDeadline -> expireShot: no input before the deadline ends the match.
TimeoutShot ==
  /\ state = Playing /\ shotId > 0
  /\ state' = Finished
  /\ shotId' = 0
  /\ target' = None
  /\ ready' = Nop
  /\ rematch' = Nop
  /\ UNCHANGED <<present, conn, pending, nextStarter, starter, streak>>

Rematch(r) ==
  /\ state = Finished /\ present[r] /\ conn[r]
  /\ LET nextRematch == [rematch EXCEPT ![r] = TRUE]
     IN IF ReadyToStart(conn, ready, nextRematch)
        THEN StartMatch
        ELSE /\ rematch' = nextRematch
             /\ ready' = ready
             /\ state' = state
             /\ UNCHANGED <<present, conn, pending,
                            nextStarter, starter, shotId, target, streak>>

Next ==
  \/ NewRoom
  \/ \E r \in Roles: Join(r)
  \/ \E r \in Roles: Disconnect(r)
  \/ \E r \in Roles: Reconnect(r)
  \/ \E r \in Roles: Leave(r)
  \/ \E r \in Roles: Timeout(r)
  \/ \E r \in Roles: \E val \in BOOLEAN: SetReady(r, val)
  \/ \E r \in Roles: SwingGood(r)
  \/ \E r \in Roles: SwingBad(r)
  \/ TimeoutShot
  \/ \E r \in Roles: Rematch(r)

Spec == Init /\ [][Next]_vars

\* ---------- Invariants checked by TLC ----------
TypeOK ==
  /\ state \in {Empty, Waiting, Ready, Playing, Finished}
  /\ \A r \in Roles: present[r] \in BOOLEAN /\ conn[r] \in BOOLEAN /\
                        ready[r] \in BOOLEAN /\ rematch[r] \in BOOLEAN /\ pending[r] \in BOOLEAN
  /\ nextStarter \in Roles /\ starter \in Roles
  /\ target \in Roles \cup {None}
  /\ shotId \in 0..MaxShot
  /\ streak \in 0..MaxShot

\* A slot can only be connected while it exists.
ConnectedExists ==
  \A r \in Roles: conn[r] => present[r]

\* No stale ready/rematch flags or grace timers survive on an absent slot.
SlotFlagsPresent ==
  \A r \in Roles: (ready[r] \/ rematch[r] \/ pending[r]) => present[r]

\* playing <=> a shot is live; a live shot has both players and a valid target.
ShotLifecycle ==
  /\ (state = Playing) <=> (shotId > 0)
  /\ (shotId > 0) => (present[Host] /\ present[Guest] /\ target \in Roles)
  /\ (state = Empty) <=> (~present[Host] /\ ~present[Guest])

\* No stale ready/rematch flags survive into a live match; finished clears ready.
FlagDiscipline ==
  /\ (state = Playing) =>
       (~ready[Host] /\ ~ready[Guest] /\ ~rematch[Host] /\ ~rematch[Guest])
  /\ (state = Finished) => (~ready[Host] /\ ~ready[Guest])

\* Every live shot targets the role whose turn it is; alternating from starter.
Alternation ==
  (shotId > 0) =>
    (target = IF shotId % 2 = 1 THEN starter ELSE Other(starter))

\* Both players present, connected and ready must start the match immediately,
\* including after a reconnect.
ReadyStartsMatch ==
  (state \in {Waiting, Ready} /\ present[Host] /\ present[Guest] /\
   conn[Host] /\ conn[Guest] /\ ready[Host] /\ ready[Guest]) => state = Playing

\* Both players asking for a rematch while connected must restart the match,
\* including after a reconnect.
RematchStartsMatch ==
  (state = Finished /\ present[Host] /\ present[Guest] /\
   conn[Host] /\ conn[Guest] /\ rematch[Host] /\ rematch[Guest]) => state = Playing

=============================================================================
