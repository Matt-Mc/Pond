export interface Post {
  id: string;
  user_id: string;
  content: string;
  image_url?: string | string[];
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export interface Profile {
  id: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  created_at: string;
  updated_at: string;
}

export interface PostWithProfile extends Post {
  profiles: Profile;
}
