import * as userRepository from "../repositories/user.repository";

export interface CreateUserInput {
    githubId: number;
    githubUsername: string;
    email?: string;
}
