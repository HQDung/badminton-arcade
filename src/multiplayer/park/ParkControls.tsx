import type { Copy } from '../../i18n'
import type { ClubPlayerSnapshot } from '../clubProtocol'
import type { ParkAction, ParkActivity, ParkCommand, ParkEvent } from './protocol'
import { friendshipActions, type ParkRelationship } from './relationship'
import './park.css'

export function ParkControls({ text, selected, relationship, event, invitation, send, disabled }: {
  text: Copy['parkOnline']; selected?: ClubPlayerSnapshot; relationship: ParkRelationship
  event?: ParkEvent; invitation?: ParkEvent; send: (command: ParkCommand) => void; disabled: boolean
}) {
  function action(value: ParkAction, activity?: ParkActivity) {
    if (!selected || (['block', 'report', 'unfriend'].includes(value) && !window.confirm(text.actions[value] + ' ' + selected.name + '?'))) return
    send({ type: 'park_action', action: value, target: selected.playerId, activity })
  }

  const invite = invitation?.invite
  const race = invitation?.activity === 'race'
  return <>
    {event && event.kind !== 'match' && event.kind !== 'relationships' && event.kind !== 'race_friends' && <p role="status">{event.player && <>{event.player} · </>}{event.kind === 'invite' && event.activity === 'race' ? text.raceInvitation : text.events[event.kind]}</p>}
    {invite && <section>
      <p>{invitation.player} · {race ? text.raceInvitation : text.events.invite}</p>
      <div className="room-tabs park-buttons">
        <button type="button" disabled={disabled} onClick={() => send({ type: 'park_reply', invite, accept: true })}>{race ? text.playRace : text.play}</button>
        <button type="button" disabled={disabled} onClick={() => send({ type: 'park_reply', invite, accept: false })}>{text.dismiss}</button>
      </div>
    </section>}
    {selected && relationship !== 'blocked' && <>
      <p>{selected.name}</p>
      <div className="room-tabs park-buttons">
        {(['wave', ...friendshipActions(relationship), ...(!invite ? ['invite'] as const : []), 'block', 'report'] as const).map(value =>
          <button type="button" key={value} disabled={disabled} onClick={() => action(value)}>{text.actions[value]}</button>,
        )}
        {!invite && <button type="button" disabled={disabled} onClick={() => action('invite', 'race')}>{text.inviteRace}</button>}
      </div>
    </>}
  </>
}
