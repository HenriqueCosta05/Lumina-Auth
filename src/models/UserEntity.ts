import { Entity, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../@types/auth/Auth';
import { OAuthProvider } from '../@types/oauth/OAuth';

@Entity('users')
export class UserEntity implements User {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  password!: string;

  @Column()
  username!: string;

  @Column({ nullable: true, type: 'varchar' })
  avatarUrl!: string | null;

  @Column({ nullable: true, type: 'varchar' })
  oauthProvider!: OAuthProvider | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column('simple-array', { default: 'user' })
  roles!: string[];
}
