with mapped as (
 select a.*,to_timestamp('2026'||stamp,'YYYYMMDDHH24MI') t, doc.user_id doctor, ch.id chair
 from demo a join doctors doc on right(doc.license_number,1)=a.d::text
 join chairs ch on right(ch.name,1)=a.c::text
)
insert into appointments(id,appointment_number,patient_id,doctor_id,chair_id,scheduled_at,duration_minutes,status,
 reason,cancelled_at,checked_in_at,started_at,completed_at,created_by,created_at,updated_at)
select md5('demo26-appt-'||n)::uuid,'LH-DEMO26-'||n,case when p=0 then '22222222-2222-4222-8222-222222222222'::uuid else md5('antam-demo26-'||p)::uuid end,doctor,chair,t,minutes,
 case state when 'N' then 'CANCELLED' when '_' then 'NO_SHOW' when 'M' then 'COMPLETED'
      when 'A' then 'ARRIVED' when 'B' then 'BOOKED' when 'C' then 'CONFIRMED' end,
 'Demo 2026',case when state='N' then t-interval '1 hour' end,
 case when state in ('M','A') then t-interval '5 minutes' end,case when state='M' then t end,
 case when state='M' then t+minutes*interval '1 minute' end,
 '95d015765a1833a1b6813012706975e5',t-lead_minutes*interval '1 minute',
 case when state='N' then t-interval '1 hour' else t+minutes*interval '1 minute' end from mapped;

insert into appointment_services(appointment_id,service_id,title_snapshot,estimated_unit_price,created_at)
select a.id,v.id,v.name,v.price,a.created_at from demo d
join appointments a on a.id=md5('demo26-appt-'||d.n)::uuid
join (select *,row_number() over(order by code collate "C") k from services) v on v.k=d.s;
do $$ begin
 if (select count(*) from appointments)<>6280 or (select count(*) from appointment_services)<>6280
 or (select count(*) from appointments where status='COMPLETED')<>5484 then
  raise exception 'Unexpected appointment count';
 end if;
end $$;
