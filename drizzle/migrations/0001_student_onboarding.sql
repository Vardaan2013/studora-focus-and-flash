ALTER TABLE public.profiles ADD COLUMN onboarding_completed boolean NOT NULL DEFAULT false;
UPDATE public.profiles SET onboarding_completed = true WHERE onboarding_completed = false;
CREATE OR REPLACE FUNCTION public.complete_onboarding(p_name text, p_subject text, p_chapter text, p_minutes integer, p_start date) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE sid uuid; uid uuid := auth.uid(); finished boolean;
BEGIN
IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to set up your study plan'; END IF;
IF length(trim(p_name)) NOT BETWEEN 1 AND 100 OR length(trim(p_subject)) NOT BETWEEN 2 AND 100 OR length(trim(p_chapter)) NOT BETWEEN 2 AND 200 OR p_minutes NOT BETWEEN 15 AND 240 OR p_start IS NULL THEN RAISE EXCEPTION 'Enter a name, subject, chapter and a daily goal between 15 and 240 minutes'; END IF;
SELECT onboarding_completed INTO finished FROM public.profiles WHERE id = uid FOR UPDATE;
IF finished THEN RETURN; END IF;
INSERT INTO public.profiles(id, display_name) VALUES(uid, trim(p_name)) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.subjects(user_id, name, color) VALUES(uid, trim(p_subject), 'chart-1') RETURNING id INTO sid;
INSERT INTO public.study_tasks(user_id, subject_id, title, chapter, due_date, duration_minutes, kind) VALUES
(uid, sid, 'Read and take notes: ' || trim(p_chapter), trim(p_chapter), p_start, p_minutes, 'study'),
(uid, sid, 'Practise and make flashcards: ' || trim(p_chapter), trim(p_chapter), p_start + 1, p_minutes, 'study'),
(uid, sid, 'Quiz and revise: ' || trim(p_chapter), trim(p_chapter), p_start + 2, p_minutes, 'study');
UPDATE public.profiles SET display_name = trim(p_name), daily_goal_minutes = p_minutes, onboarding_completed = true, updated_at = now() WHERE id = uid;
END; $$;
REVOKE ALL ON FUNCTION public.complete_onboarding(text,text,text,integer,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text,text,text,integer,date) TO authenticated;