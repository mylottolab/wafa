-- 56 🎵 DJ 위브: 멈춰 둔 상태에서 방장이 새 곡을 신청하면, 멈춘 곡을 이어 틀지 않고 새 곡을 바로 틀기 (2027-01-01)
--   dj_play_now(방 코드, 게스트 키, 신청 id) — 방장만. 지금 곡은 「다 들음」으로 넘기고, 새 곡을 처음부터 바로 재생.
--   AI 멘트 · 징글은 건너뜀(바로 틀기라서). 내 곡(tr:)은 기존 순서대로(_dj_next)로 처리.
create or replace function public.dj_play_now(p_code text, p_guest text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; q dj_queue;
begin
  select * into r from dj_rooms where code = p_code for update;
  if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  select * into q from dj_queue where id = p_id and room = p_code and status = 'wait';
  if q.id is null then return jsonb_build_object('ok', false, 'error', 'no_item'); end if;
  if q.video_id like 'tr:%' then return jsonb_build_object('ok', false, 'error', 'track'); end if;
  if r.now_id is not null then update dj_queue set status = 'done', played_at = coalesce(played_at, now()) where id = r.now_id and status = 'playing'; end if;
  update dj_queue set status = 'playing', played_at = now() where id = q.id;
  update dj_rooms set now_id = q.id, now_video = q.video_id, now_title = q.title,
                      now_by = case when q.auto then null else q.nick || case when cardinality(q.also) > 0 then ' 외 ' || cardinality(q.also) || '명' else '' end end,
                      now_note = q.note, started_at = now() + interval '1 second',
                      now_jingle = null, now_jingle_dur = null, song_n = song_n + 1, now_track_url = null, now_card = null,
                      prev_id = r.now_id, paused_pos = null, last_guest = q.guest,
                      skip_for = null, skip_votes = '{}', active_at = now() where code = p_code;
  return jsonb_build_object('ok', true, 'id', q.id);
end $$;
revoke all on function public.dj_play_now(text, text, bigint) from public;
grant execute on function public.dj_play_now(text, text, bigint) to anon, authenticated;

select 'dj play now ok' as result;
