CREATE TABLE "fangraphs_rankings" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"name_norm" text NOT NULL UNIQUE,
	"pos" text,
	"org" text,
	"rk" integer,
	"age" numeric(4,1),
	"hit" text,
	"pwr_g" text,
	"pwr_r" text,
	"spd" text,
	"fld" text,
	"fv" text,
	"hh" numeric(5,3),
	"cs" text,
	"imported_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
