CREATE TABLE users(id SERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN('learner','instructor','author','assessor','admin')),created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE courses(id SERIAL PRIMARY KEY,instructor_id INT REFERENCES users(id),title TEXT NOT NULL,
 description TEXT NOT NULL,emoji TEXT DEFAULT '📘',created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE lessons(id SERIAL PRIMARY KEY,course_id INT NOT NULL REFERENCES courses(id),position INT NOT NULL,
 title TEXT NOT NULL,content TEXT NOT NULL,UNIQUE(course_id,position));
CREATE TABLE questions(id SERIAL PRIMARY KEY,course_id INT NOT NULL REFERENCES courses(id),text TEXT NOT NULL,
 options JSONB NOT NULL,correct_index INT NOT NULL);
CREATE TABLE enrollments(user_id INT REFERENCES users(id),course_id INT REFERENCES courses(id),
 enrolled_at TIMESTAMPTZ DEFAULT now(),PRIMARY KEY(user_id,course_id));
CREATE TABLE progress(user_id INT REFERENCES users(id),lesson_id INT REFERENCES lessons(id),
 completed_at TIMESTAMPTZ DEFAULT now(),PRIMARY KEY(user_id,lesson_id));
CREATE TABLE attempts(id SERIAL PRIMARY KEY,user_id INT NOT NULL REFERENCES users(id),course_id INT NOT NULL REFERENCES courses(id),
 score_pct INT NOT NULL,passed BOOLEAN NOT NULL,created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE submissions(id SERIAL PRIMARY KEY,user_id INT NOT NULL REFERENCES users(id),course_id INT NOT NULL REFERENCES courses(id),
 body TEXT NOT NULL,grade INT CHECK(grade BETWEEN 0 AND 100),feedback TEXT,UNIQUE(user_id,course_id));
CREATE TABLE certificates(user_id INT REFERENCES users(id),course_id INT REFERENCES courses(id),
 code UUID NOT NULL DEFAULT gen_random_uuid(),issued_at TIMESTAMPTZ DEFAULT now(),PRIMARY KEY(user_id,course_id));
INSERT INTO courses(title,description,emoji) VALUES
('Intro to Web Development','HTML, CSS aur JavaScript ki basics, step by step.','🌐'),
('Python for Beginners','Variables se functions tak, simple examples ke saath.','🐍');
INSERT INTO lessons(course_id,position,title,content) VALUES
(1,1,'How the web works','Browser server se request bhejta hai aur response me HTML milta hai.'),
(1,2,'HTML structure','HTML page ko headings, paragraphs aur links jaise elements me todta hai.'),
(1,3,'Styling with CSS','CSS se colors, spacing aur layout control hota hai.'),
(1,4,'JavaScript basics','JavaScript page ko interactive banata hai: events, variables, functions.'),
(2,1,'Variables','Variable ek naam hai jisme value store hoti hai.'),
(2,2,'Functions','Function ek reusable code block hai jo input leke output deta hai.');
INSERT INTO questions(course_id,text,options,correct_index) VALUES
(1,'Browser server ko kya bhejta hai?','["Response","Request","Database","Image only"]',1),
(1,'Page ka structure kaun define karta hai?','["CSS","HTML","SQL","Docker"]',1),
(1,'Colors aur spacing kaun control karta hai?','["CSS","HTTP","Redis","Git"]',0),
(1,'Page ko interactive kaun banata hai?','["HTML","JavaScript","PNG","DNS"]',1),
(2,'Value store karne ke liye kya use hota hai?','["Variable","Comment","Port","Index"]',0),
(2,'Reusable code block ko kya kehte hain?','["Loop","Function","Import","Tuple"]',1);
