import { Request, Response } from "express";
import { CreateUserInput } from "../models/user.model";
import  *  as userRespository from "../repositories/user.repository";

export async function createUser( req: Request,res: Response) {
    try {
        const { githubId, githubUsername, email }: CreateUserInput = req.body;
        const isUserExist = await userRespository.findUserByGithubId(githubId);
        if (isUserExist) {
            return res.status(400).json({
                ResultCode: 400,
                ReturnMessage: "User already exists"
            })
        }

        const user = await userRespository.createUser({ githubId, githubUsername, email });
        if(user){
            return res.status(201).json({
                ResultCode: 201,
                ReturnMessage: "User created successfully"
            });
        }

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            ResultCode: 500,
            ReturnMessage: "Failed to create user"
        });
    }
}

